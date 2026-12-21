import json, re, subprocess, unicodedata
def vocabulario(repo):
    js = "const vm=require('vm'),fs=require('fs');const w={window:{}};vm.createContext(w);for(const f of ['cronograma-taxonomia.js','cronograma-conteudo.js'])vm.runInContext(fs.readFileSync(process.argv[1]+'/arquivos/'+f,'utf8'),w);const s=new Set();for(const e of Object.values(w.window.DPE_CONTEUDOS_EDITAIS))if(e.id!=='rn-2025')for(const d of e.disciplinas)for(const t of d.topicos)for(const p of (t.texto||'').split(/[^A-Za-zÀ-ú]+/))if(p)s.add(p.normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase());process.stdout.write(JSON.stringify([...s]));"
    out = subprocess.run(["node", "-e", js, repo], capture_output=True, text=True, encoding="utf-8")
    if out.returncode: raise SystemExit(out.stderr)
    return set(json.loads(out.stdout))
