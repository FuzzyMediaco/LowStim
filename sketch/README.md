# LowStim sketch and character weights

Quick, Draw! images come from Google Creative Lab and contributors under CC BY 4.0. Rocket, witch, and money-bag strokes use authored synthetic patterns. `train-expanded.py` fetches and normalizes classified drawings and can reproduce the older MLP. `train-vision.py` reuses its rasterizer and split and trains a quantized CNN. [Quick, Draw! data](https://github.com/googlecreativelab/quickdraw-dataset)

The character model uses the uppercase and digit subset of EMNIST Balanced from NIST. EMNIST is derived from NIST Special Database 19, which NIST releases as public-domain OCR data. Cite Gregory Cohen, Saeed Afshar, Jonathan Tapson, and André van Schaik, “EMNIST: Extending MNIST to Handwritten Letters,” IJCNN 2017. [Dataset](https://www.nist.gov/itl/products-and-services/emnist-dataset) · [NIST Special Database 19](https://www.nist.gov/srd/nist-special-database-19) · [Paper](https://arxiv.org/abs/1702.05373)

The recorded training used CPU PyTorch 2.8.0 and NumPy 2.3.5, two threads, and the fixed seeds in the source. Preserve the held-out split when measuring changes separately from the training set. [Evaluation](../offline/evaluation/README.md)
