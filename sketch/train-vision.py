"""Train the local sketch and optional handwriting classifiers. See sketch/README.md."""
import argparse
import base64
import gzip
import hashlib
import json
from pathlib import Path
import runpy
import zipfile

import numpy as np
import torch
from torch import nn
from torch.nn import functional as F


class Classifier(nn.Sequential):
    def __init__(self, classes):
        super().__init__(nn.Conv2d(1, 12, 3, stride=2, padding=1), nn.ReLU(),
                         nn.Conv2d(12, 24, 3, stride=2, padding=1), nn.ReLU(),
                         nn.Flatten(), nn.Linear(600, classes))


def handwriting(path):
    labels = list("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ")
    with zipfile.ZipFile(path) as zipped:
        mapping = next(name for name in zipped.namelist() if name.endswith("/emnist-balanced-mapping.txt"))
        keys = dict(map(int, row.split()) for row in zipped.read(mapping).decode().splitlines())
        result = []
        for split in ("train", "test"):
            files = [next(name for name in zipped.namelist() if name.endswith(f"/emnist-balanced-{split}-{kind}.gz"))
                     for kind in ("images-idx3-ubyte", "labels-idx1-ubyte")]
            images = np.frombuffer(gzip.decompress(zipped.read(files[0])), dtype=np.uint8, offset=16).reshape(-1, 28, 28)
            targets = np.frombuffer(gzip.decompress(zipped.read(files[1])), dtype=np.uint8, offset=8)
            keep = [i for i, key in keys.items() if chr(key) in labels]
            selected = np.isin(targets, keep)
            images = images[selected].transpose(0, 2, 1)
            targets = np.array([labels.index(chr(keys[key])) for key in targets[selected]])
            data = np.zeros((len(images), 20, 20), np.float32)
            for i, image in enumerate(images):
                yy, xx = np.where(image > 40)
                if not len(yy):
                    continue
                crop = image[yy.min():yy.max()+1, xx.min():xx.max()+1]
                h, w = crop.shape
                width, height = max(1, round(w * 16 / max(h,w))), max(1, round(h * 16 / max(h,w)))
                xs = np.linspace(0,w-1,width).round().astype(int)
                ys = np.linspace(0,h-1,height).round().astype(int)
                a,b = (20-height)//2,(20-width)//2
                data[i,a:a+height,b:b+width] = crop[np.ix_(ys,xs)] / 255
            result += [data.reshape(-1, 400), targets]
    return (labels, *result)


def sketch(args):
    return runpy.run_path(str(Path(__file__).with_name("train-expanded.py")))["prepare"](args)


def transform(x, torch_generator, stress=False, strength=None):
    n = len(x)
    u = torch.rand((n,4), generator=torch_generator) * 2 - 1
    if strength is None:
        strength = 1.1 if stress else 0.75
    a = u[:,0] * .29 * strength
    scale = 1 + u[:,1] * .17 * strength
    matrix = torch.stack((a.cos()*scale, -a.sin(), u[:,2]*.18*strength,
                          a.sin(), a.cos()*scale, u[:,3]*.18*strength), dim=1).reshape(n,2,3)
    moved = F.grid_sample(x, F.affine_grid(matrix,x.shape,align_corners=False),align_corners=False)
    if stress:
        # A narrow gap removes some ink and models an incomplete stroke.
        for i in range(n):
            column = 3 + i % 14
            moved[i,:,:,column:column+2] *= .1
    return moved


def rough_ink(images, generator):
    """Model a short lifted pen or a missed stroke, including faint ink."""
    warped = transform(images, generator, strength=1.50)
    n = len(warped)
    columns = torch.arange(20).view(1, 1, 1, 20)
    rows = torch.arange(20).view(1, 1, 20, 1)
    at = torch.randint(4, 15, (n, 1, 1, 1), generator=generator)
    axis = torch.rand((n, 1, 1, 1), generator=generator) < .5
    drop = torch.rand((n, 1, 1, 1), generator=generator) < .53
    gap = torch.where(axis, columns, rows) - at
    breaks = (gap >= 0) & (gap < 2) & drop
    strength = .75 + torch.rand((n, 1, 1, 1), generator=generator) * .25
    return torch.where(breaks, warped * .07, warped * strength)


def main(args):
    torch.set_num_threads(args.threads)
    torch.manual_seed(172129 if args.glyphs else 781403)
    labels, train_x, train_y, test_x, test_y = handwriting(args.glyphs) if args.glyphs else sketch(args)
    to_images = lambda data: torch.from_numpy(data.reshape(-1,1,20,20)).float()
    x, test = to_images(train_x), to_images(test_x)
    y, expected = torch.as_tensor(train_y, dtype=torch.long), torch.as_tensor(test_y, dtype=torch.long)
    generator = torch.Generator().manual_seed(6142)
    model = Classifier(len(labels))
    if args.rough_start:
        start = json.loads(args.rough_start.read_text().split("=", 1)[1].strip().rstrip(";"))
        if args.glyphs or start["labels"] != labels:
            raise ValueError("The rough-ink profile requires matching sketch weights.")
        with torch.no_grad():
            for parameter, (scale, encoded) in zip(model.parameters(), start["layers"], strict=True):
                values = np.frombuffer(base64.b64decode(encoded), dtype=np.int8).copy()
                parameter.copy_(torch.from_numpy(values).reshape(parameter.shape) * scale)
    learning_rate = .0018 if args.rough_start else .004
    optimizer = torch.optim.AdamW(model.parameters(), lr=learning_rate, weight_decay=.012)
    batches = (len(x) + 255)//256
    scheduler = torch.optim.lr_scheduler.OneCycleLR(optimizer, learning_rate, epochs=args.epochs,steps_per_epoch=batches)

    def predict(images):
        with torch.inference_mode():
            return torch.cat([model(part) for part in images.split(512)])

    for epoch in range(args.epochs):
        model.train()
        for indices in torch.randperm(len(x), generator=generator).split(256):
            inp=x[indices]
            if args.rough_start:
                count = len(inp) // 2
                inp = torch.cat((rough_ink(inp[:count], generator), inp[count:]))
            elif epoch > 0:
                inp=transform(inp,generator)
                if args.glyphs:
                    # Make printed and digitized ink more robust to fine stylus strokes.
                    faint=.45+torch.rand((len(inp),1,1,1),generator=generator)*.55
                    inp=inp*faint
            logits=model(inp)
            loss=F.cross_entropy(logits,y[indices],label_smoothing=.03)
            optimizer.zero_grad()
            loss.backward()
            optimizer.step()
            scheduler.step()
        model.eval()
        print(epoch+1,round(float((predict(test).argmax(1)==expected).float().mean()),4),flush=True)

    layers=[]
    with torch.no_grad():
        for weight in model.parameters():
            scale=float(weight.abs().max()/127)
            values=(weight/scale).round().clamp(-127,127).to(torch.int8)
            weight.copy_(values.float()*scale)
            layers.append([scale,base64.b64encode(values.numpy().tobytes()).decode()])
    model.eval()
    logits = predict(test)
    probs = logits.softmax(1)
    confident = (probs.topk(2).values[:,0] > .59) & ((probs.topk(2).values[:,0]-probs.topk(2).values[:,1])>.18)
    predicted=logits.argmax(1)
    stress=transform(test,torch.Generator().manual_seed(9823),stress=True)
    info={"classes":len(labels),"train":len(x),"holdout":len(test),"accuracy":float((predicted==expected).float().mean()),
          "stress_accuracy":float((predict(stress).argmax(1)==expected).float().mean()),
          "confidence_coverage":float(confident.float().mean()),"confident_accuracy":float((predicted[confident]==expected[confident]).float().mean()),
          "per_label":{label:round(float((predicted[expected==i]==i).float().mean()),4) for i,label in enumerate(labels)}}
    if not args.glyphs:
        original=json.loads(args.baseline.read_text().split("=",1)[1].strip().rstrip(";"))
        weights=[torch.from_numpy(np.frombuffer(base64.b64decode(data),dtype=np.int8).copy()).float()*scale for scale,data in original["layers"]]
        def baseline(data):
            w,b,u,v=weights
            return float((((data.reshape(-1,400)@w.reshape(400,-1)+b).relu()@u.reshape(len(b),-1)+v).argmax(1)==expected).float().mean())
        if original["labels"]==labels:
            info.update(baseline_accuracy=baseline(test),baseline_stress_accuracy=baseline(stress))
    result={"labels":labels,"layers":layers}
    if args.rough_start:
        result["version"] = "quickdraw-cnn-2"
        info["starting_weights_sha256"] = hashlib.sha256(args.rough_start.read_bytes()).hexdigest()
    variable="LOWSTIM_GLYPHS" if args.glyphs else "LOWSTIM_VISION"
    args.out.write_text("globalThis."+variable+"="+json.dumps(result,separators=(",",":"))+";\n")
    info["sha256"]=hashlib.sha256(args.out.read_bytes()).hexdigest()
    args.report.write_text(json.dumps(info,indent=2)+"\n")
    print(json.dumps({k:v for k,v in info.items() if k!="per_label"},indent=2),flush=True)


if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("datasets",type=Path)
    p.add_argument("out",type=Path)
    p.add_argument("report",type=Path)
    p.add_argument("--glyphs",type=Path)
    p.add_argument("--rough-start",type=Path)
    p.add_argument("--baseline",type=Path,default=Path("dist/sketch-model.js"))
    p.add_argument("--count",type=int,default=1200)
    p.add_argument("--epochs",type=int,default=15)
    p.add_argument("--threads",type=int,default=2)
    main(p.parse_args())
