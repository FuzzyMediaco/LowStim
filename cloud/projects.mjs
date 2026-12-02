import {isCreation, isRecipe} from "./scene-validation.mjs";

const validId = id => typeof id === "string" && /^[a-zA-Z0-9_-]{1,80}$/.test(id);
const fields = "id,title,recipe,deleted,revision,changed_at,mutation";
const compatibilityFields = "id,title,recipe,0 AS deleted,1 AS revision,saved_at AS changed_at,NULL AS mutation";

function decode(row) {
  if (!row) return null;
  const {id,revision,changed_at:savedAt,deleted,mutation,title} = row;
  if (deleted) return {id,revision,savedAt,deleted:true,mutation};
  try {
    const recipe = JSON.parse(row.recipe);
    if (!isRecipe(recipe)) return null;
    return {id,revision,savedAt,title,recipe,mutation};
  } catch { return null; }
}

async function current(db,owner,id) {
  return db.prepare(`SELECT ${fields} FROM project_heads WHERE account_id=?1 AND id=?2
    UNION ALL SELECT ${compatibilityFields} FROM creations WHERE account_id=?1 AND id=?2
    AND NOT EXISTS(SELECT 1 FROM project_heads WHERE account_id=?1 AND id=?2) LIMIT 1`).bind(owner,id).first();
}

export async function projects(request,db,url,owner,json,readBody) {
  if (request.method === "GET") {
    const id=url.searchParams.get("id"), after=url.searchParams.get("after")??"";
    if (url.searchParams.get("owner")!==owner) return json({error:"Account changed. Sign in again to sync."},409);
    if (id) {
      if (!validId(id)) return json({error:"Invalid project ID."},400);
      const {results}=await db.prepare(`SELECT ${fields} FROM project_history WHERE account_id=? AND id=? ORDER BY revision DESC LIMIT 32`).bind(owner,id).all();
      if (!results.length) {
        const entry=decode(await current(db,owner,id));
        return json({history:entry?[entry]:[]});
      }
      return json({history:results.map(decode).filter(Boolean)});
    }
    if (after && !validId(after)) return json({error:"Invalid library cursor."},400);
    const {results}=await db.prepare(`SELECT ${fields} FROM project_heads WHERE account_id=?1 AND id>?2
      UNION ALL SELECT ${compatibilityFields} FROM creations AS old
      WHERE account_id=?1 AND id>?2 AND NOT EXISTS(SELECT 1 FROM project_heads AS head WHERE head.account_id=?1 AND head.id=old.id)
      ORDER BY id LIMIT 24`).bind(owner,after).all();
    return json({projects:results.map(decode).filter(Boolean), after:results.length===24?results.at(-1).id:null});
  }
  const payload=await readBody(request);
  const {id,owner:expected,base,mutation,deleted,title,recipe}=payload;
  if (expected!==owner) return json({error:"Account changed. Sign in again to sync."},409);
  if (!validId(id)||!validId(mutation)||!Number.isSafeInteger(base)||base<0||base>=2147483646||
      (deleted!==undefined&&typeof deleted!=="boolean") || (deleted!==true&&!isCreation({id,title,recipe}))) return json({error:"This project could not be saved."},400);
  const priorMutation=await db.prepare(`SELECT ${fields} FROM project_history WHERE account_id=? AND id=? AND mutation=?`).bind(owner,id,mutation).first();
  if (priorMutation) return json({project:decode(priorMutation)});
  const write=await db.prepare(`INSERT INTO project_heads(account_id,id,revision,title,recipe,deleted,changed_at,mutation)
    SELECT ?1,?2,?3+1,?4,?5,?6,?7,?8
    WHERE COALESCE((SELECT revision FROM project_heads WHERE account_id=?1 AND id=?2),
      (SELECT 1 FROM creations WHERE account_id=?1 AND id=?2),0)=?3
    ON CONFLICT(account_id,id) DO UPDATE SET revision=excluded.revision,title=excluded.title,recipe=excluded.recipe,
      deleted=excluded.deleted,changed_at=excluded.changed_at,mutation=excluded.mutation
    WHERE project_heads.revision=?3
    RETURNING ${fields}`).bind(owner,id,base,deleted?null:title.trim(),deleted?null:JSON.stringify(recipe),+Boolean(deleted),Date.now(),mutation).first();
  if (write) return json({project:decode(write)});
  const head=await current(db,owner,id);
  if (head?.mutation===mutation) return json({project:decode(head)});
  if (head&&!head.deleted&&!deleted&&head.title===title.trim()&&head.recipe===JSON.stringify(recipe)) return json({project:decode(head)});
  return json({error:"This project changed on another device.",project:decode(head)},409);
}
