/* Small XML attribute adapter for deterministic SVG export in Node tests.
 * Browser verification uses the actual DOM and canvas renderer as well. */
const fs=require('node:fs');
class Element {
 constructor(tag, attrs={}) {this.tagName=tag;this.attrs={...attrs};this.children=[];this.style={};}
 get id(){return this.attrs.id}
 get childNodes(){return this.children}
 replaceChildren(...nodes){this.children=nodes;}
 getAttribute(key){return Object.hasOwn(this.attrs,key)?this.attrs[key]:null}
 setAttribute(key,value){this.attrs[key]=String(value)}
 removeAttribute(key){delete this.attrs[key]}
 querySelector(selector){return this.querySelectorAll(selector)[0]||null}
 querySelectorAll(selector){
  const match=e=>selector.startsWith('#')?e.id===selector.slice(1):selector.startsWith('[')?(()=>{const m=selector.match(/^\[([^=\]]+)(?:="([^"]*)")?\]$/);return m&&(m[2]===undefined?e.getAttribute(m[1])!==null:e.getAttribute(m[1])===m[2])})():e.tagName===selector;
  const result=[];const visit=e=>{for(const c of e.children)if(c instanceof Element){if(match(c))result.push(c);visit(c)}};visit(this);return result;
 }
 serialize(){const attrs=Object.entries(this.attrs).map(([k,v])=>` ${k}="${v.replaceAll('&','&amp;').replaceAll('"','&quot;')}"`).join('');return `<${this.tagName}${attrs}>${this.children.map(c=>c instanceof Element?c.serialize():c).join('')}</${this.tagName}>`}
}
function parse(source){
 const container=new Element('document'),stack=[container];
 for(const token of source.match(/<!--[\s\S]*?-->|<[^>]+>|[^<]+/g)||[]){
  if(token.startsWith('<?')||token.startsWith('<!'))continue;
  if(token.startsWith('</')){stack.pop();continue}
  if(token.startsWith('<')){
   const tag=token.match(/^<([\w:-]+)/)[1],attrs={};
   for(const m of token.matchAll(/([\w:-]+)="([^"]*)"/g))attrs[m[1]]=m[2].replaceAll('&quot;','"').replaceAll('&amp;','&');
   const el=new Element(tag,attrs);stack.at(-1).children.push(el);if(!token.endsWith('/>'))stack.push(el);
  }else stack.at(-1).children.push(token);
 }
 return container.querySelector('svg');
}
module.exports={parse,load:file=>parse(fs.readFileSync(file,'utf8'))};
