const WebSocket = require('ws');
let wss = null;
function initWebSocketServer(httpServer){
  wss = new WebSocket.Server({server:httpServer});
  wss.on('connection',socket=>{
    socket.send(JSON.stringify({type:'CONNECTED'}));
    socket.on('message',msg=>{
      try{const data=JSON.parse(msg);if(data.type==='PING')socket.send(JSON.stringify({type:'PONG'}));}catch(e){}
    });
    socket.on('close',()=>{});
  });
}
function broadcast(data){
  if(!wss)return;
  const msg=JSON.stringify(data);
  wss.clients.forEach(c=>{if(c.readyState===WebSocket.OPEN)c.send(msg);});
}
module.exports={initWebSocketServer,broadcast};
