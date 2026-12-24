/* Self-contained SVG -> browser-rendered PNG. No network or external assets. */
(() => {
 async function png(svg,height) {
  const clone=svg.cloneNode(true),width=Math.round(height*1664/1199);
  clone.removeAttribute('class');clone.removeAttribute('style');
  clone.setAttribute('width',width);clone.setAttribute('height',height);
  clone.setAttribute('viewBox','-176 0 1664 1199');
  const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)],{type:'image/svg+xml'}));
  try {
   const img=new Image();img.src=url;await img.decode();
   const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
   canvas.getContext('2d').drawImage(img,0,0,width,height);
   return canvas.toDataURL('image/png');
  }finally{URL.revokeObjectURL(url)}
 }
 function download(data,filename,type='application/json') {
  const url=data.startsWith('data:')?data:URL.createObjectURL(new Blob([data],{type}));
  const link=document.createElement('a');link.href=url;link.download=filename;link.click();
  if(!data.startsWith('data:')) setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 window.CorcCapture={png,download};
})();
