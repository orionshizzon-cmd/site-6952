import { useState } from "react";
import type { ProductDTO } from "../../api/database/schema";
import { useAdminProducts } from "../queries/products";
import { formatBRL } from "../lib/money";

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Não foi possível carregar a foto ou o logo. Verifique o acesso à imagem."));
    img.src = url;
  });
}
function contain(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const scale = Math.min(w / img.naturalWidth, h / img.naturalHeight);
  const iw = img.naturalWidth * scale, ih = img.naturalHeight * scale;
  ctx.drawImage(img, x + (w-iw)/2, y + (h-ih)/2, iw, ih);
}
function fit(ctx: CanvasRenderingContext2D, text: string, y: number, size: number, width: number, family = "Arial") {
  ctx.font = "600 " + size + "px " + family;
  while (ctx.measureText(text).width > width && size > 18) {
    size -= 2;
    ctx.font = "600 " + size + "px " + family;
  }
  ctx.fillText(text, 540, y, width);
}
async function render(p: ProductDTO, url: string, height: number, natural: boolean, color: string, included: boolean): Promise<File> {
  const [photo, logo] = await Promise.all([loadImage(url), loadImage("/images/logo-rafa-laser-nobg.png")]);
  const canvas = document.createElement("canvas");
  canvas.width = 1080; canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas indisponível.");
  const bg = ctx.createLinearGradient(0,0,1080,height);
  bg.addColorStop(0,natural?"#453b30":"#202020");
  bg.addColorStop(1,"#101010");
  ctx.fillStyle=bg; ctx.fillRect(0,0,1080,height);
  if (natural) {
    const light=ctx.createRadialGradient(220,200,20,220,200,850);
    light.addColorStop(0,"rgba(235,205,160,0.24)"); light.addColorStop(1,"rgba(235,205,160,0)");
    ctx.fillStyle=light; ctx.fillRect(0,0,1080,height);
  }
  const photoH=height-420;
  contain(ctx,photo,72,36,936,photoH);
  ctx.textAlign="center"; ctx.fillStyle="#fff";
  fit(ctx,p.name,height-338,52,940,"Georgia");
  ctx.fillStyle="#ded7ca";
  const detail=[color,p.shortDescription].filter(Boolean).join(" · ");
  fit(ctx,detail,height-285,30,930);
  ctx.fillStyle="#e8c784";
  fit(ctx,p.price == null?"Sob consulta":formatBRL(p.price),height-204,76,930);
  if (included && p.customizable) {
    ctx.fillStyle="#fff"; fit(ctx,"Valor já inclui personalização a laser.",height-155,27,930);
  }
  contain(ctx,logo,320,height-135,440,112);
  const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error("Falha ao exportar.")),"image/png"));
  return new File([blob], "rafa-laser-"+p.id+"-"+height+".png",{type:"image/png"});
}

export function DivulgacaoTab() {
  const products=useAdminProducts(true);
  const [selected,setSelected]=useState<number[]>([]);
  const [photos,setPhotos]=useState<Record<number,string>>({});
  const [colors,setColors]=useState<Record<number,string>>({});
  const [height,setHeight]=useState(1350);
  const [natural,setNatural]=useState(true);
  const [included,setIncluded]=useState(true);
  const [query,setQuery]=useState("");
  const [results,setResults]=useState<{file:File;url:string}[]>([]);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const list=(products.data??[]).filter(p=>p.active);
  function clear() { setResults(old=>{old.forEach(x=>URL.revokeObjectURL(x.url));return [];}); }
  async function generate() {
    clear();setBusy(true);setError("");
    const output:{file:File;url:string}[]=[];
    const errors:string[]=[];
    try {
      for (const p of list.filter(p=>selected.includes(p.id))) {
        try {
          const file=await render(p,photos[p.id]||p.image,height,natural,colors[p.id]||"",included);
          output.push({file,url:URL.createObjectURL(file)});
        } catch(e) { errors.push(p.name+": "+(e instanceof Error?e.message:"Falha na geração.")); }
      }
      setResults(output);setError(errors.join(" / "));
    } finally {setBusy(false);}
  }
  async function share(files:File[]) {
    try {
      if (!navigator.canShare?.({files})) throw new Error("Compartilhamento de arquivos indisponível. Use Salvar PNG.");
      await navigator.share({files});
    } catch(e) { if (!(e instanceof DOMException && e.name==="AbortError")) setError(e instanceof Error?e.message:"Falha ao compartilhar."); }
  }
  const cls="rounded-lg border border-border bg-background p-2 text-sm";
  return <section className="space-y-4">
    <h2 className="font-display text-2xl font-bold">Central de Divulgação</h2>
    <p className="text-sm text-muted-foreground">Artes Premium Rafa Laser com fotos reais, preço de venda e logo oficial.</p>
    <fieldset disabled={busy} className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <label>Formato <select className={cls} value={height} onChange={e=>{clear();setHeight(Number(e.target.value));}}><option value={1080}>Feed quadrado</option><option value={1350}>Feed vertical</option><option value={1920}>Stories / Status</option></select></label>
        <label>Estilo <select className={cls} value={String(natural)} onChange={e=>{clear();setNatural(e.target.value==="true");}}><option value="true">Premium Natural</option><option value="false">Premium Minimalista</option></select></label>
        <label><input type="checkbox" checked={included} onChange={e=>{clear();setIncluded(e.target.checked);}}/> Informar personalização inclusa</label>
      </div>
      <input className={cls+" w-full"} placeholder="Buscar produto" value={query} onChange={e=>setQuery(e.target.value)}/>
      {products.isLoading && <p>Carregando produtos...</p>}
      {products.isError && <p role="alert">Falha ao carregar produtos.</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        {list.filter(p=>(p.name+" "+p.category).toLowerCase().includes(query.toLowerCase())).map(p=><div key={p.id} className="rounded-xl border border-border p-3">
          <label className="flex items-center gap-3"><input type="checkbox" checked={selected.includes(p.id)} onChange={e=>{clear();setSelected(old=>e.target.checked?[...old,p.id]:old.filter(id=>id!==p.id));}}/><img className="h-16 w-16 object-contain" src={photos[p.id]||p.image} alt={p.name}/><span>{p.name}<br/>{p.price==null?"Sob consulta":formatBRL(p.price)}</span></label>
          {selected.includes(p.id)&&<div className="mt-2 flex flex-wrap gap-2">
            <label>Foto <select className={cls} value={photos[p.id]||p.image} onChange={e=>{clear();setPhotos(old=>({...old,[p.id]:e.target.value}));}}>{[...new Set([p.image,...p.media.filter(m=>m.type==="image").map(m=>m.url)])].map((url,i)=><option key={url} value={url}>Foto {i+1}</option>)}</select></label>
            <label>Cor da foto <select className={cls} value={colors[p.id]||""} onChange={e=>{clear();setColors(old=>({...old,[p.id]:e.target.value}));}}><option value="">Não informar</option>{p.colors.map(c=><option key={c.name}>{c.name}</option>)}</select></label>
          </div>}
        </div>)}
      </div>
      <button className="rounded-full bg-gold px-5 py-3 font-bold text-black disabled:opacity-50" disabled={!selected.length||busy} onClick={generate}>{busy?"Gerando...":"Gerar artes ("+selected.length+")"}</button>
    </fieldset>
    {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
    {results.length>1&&<button className={cls} onClick={()=>share(results.map(x=>x.file))}>Compartilhar todas</button>}
    <div className="grid gap-4 sm:grid-cols-2">{results.map(x=><div key={x.url} className="space-y-2"><img src={x.url} alt="Prévia da arte comercial" className="w-full rounded-xl"/><div className="flex gap-2"><a className={cls} href={x.url} download={x.file.name}>Salvar PNG</a><button className={cls} onClick={()=>share([x.file])}>Compartilhar</button></div></div>)}</div>
  </section>;
}
