'use strict';
const sharp=require('sharp');
class InputError extends Error{
  constructor(message,status=400){super(message);this.status=status}
}
async function readJSON(req){
  if(req.headers['content-type']?.split(';')[0]!=='application/json')throw new InputError('请使用 JSON 提交',415);
  const chunks=[];
  let size=0;
  for await(const part of req){
    size+=part.length;
    if(size>145000)throw new InputError('提交内容过大',413);
    chunks.push(part);
  }
  try{
    const data=JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if(data&&typeof data==='object'&&!Array.isArray(data))return data;
  }catch{}
  throw new InputError('提交格式有误');
}
function validate(body){
  const text=s=>typeof s==='string'?s.trim():'';
  const employee=text(body.employeeNo).normalize('NFKC').toUpperCase();
  const name=text(body.name).normalize('NFC');
  const message=text(body.message).replace(/\r\n?/g,'\n');
  const request=text(body.requestId);
  const forbidden=/[\p{Cc}\u202a-\u202e\u2066-\u2069\u200b\ufeff]/u;
  if(!/^[A-Z0-9][A-Z0-9._-]{0,31}$/.test(employee))throw new InputError('请填写有效工号，最长 32 位');
  if(!name||Array.from(name).length>20||forbidden.test(name))throw new InputError('姓名请填写 1 至 20 个字');
  if(!message||Array.from(message).length>60||forbidden.test(message.replaceAll('\n','')))throw new InputError('祝福请填写 1 至 60 个字');
  if(!/^[A-Za-z0-9_-]{16,80}$/.test(request))throw new InputError('请刷新页面重新提交');
  return {employee,name,message,request};
}
// 只接收移动页裁剪后的 JPEG，解码限制和重新编码均在服务端执行。
async function avatar(value){
  if(value==null||value==='')return null;
  if(typeof value!=='string'||value.length>137000||!/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(value)){
    throw new InputError('请重新选择头像');
  }
  try{
    const input=Buffer.from(value.slice(23),'base64');
    const image=sharp(input,{limitInputPixels:512*512,failOn:'warning'});
    const {format,width,height}=await image.metadata();
    if(format!=='jpeg'||width>512||height>512)throw Error();
    return await image.rotate().resize(256,256).jpeg({quality:82}).toBuffer();
  }catch{throw new InputError('头像无效，请重新选择')}
}
module.exports={InputError,readJSON,validate,avatar};
