'use strict';
// 每次独立扫码模拟一个新浏览器。仅测试客户端保存响应下发的 Cookie。
module.exports=async function visit(app){
  const response=await fetch(app.url+'/submit.html?e='+app.event.slice(0,8));
  await response.text();
  return response.headers.get('set-cookie').split(';')[0];
};
