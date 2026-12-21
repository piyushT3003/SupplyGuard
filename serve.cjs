const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const bind='127.0.0.1',port=Number(process.env.PORT||4173);
http.createServer((req,res)=>{
 if(!['GET','HEAD'].includes(req.method))return res.writeHead(405).end();
 if(!['/','/index.html'].includes(req.url.split('?')[0]))return res.writeHead(404).end();
 fs.readFile(path.join(__dirname,'dist','index.html'),(error,page)=>{
  if(error)return res.writeHead(503).end('Run npm run build first.');
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','X-Content-Type-Options':'nosniff','Cache-Control':'no-cache'});
  res.end(page)
 })
}).listen(port,bind,()=>console.log('http://'+bind+':'+port))
