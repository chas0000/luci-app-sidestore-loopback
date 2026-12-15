'use strict';
'require view';
'require form';
'require fs';
'require uci';
'require ui';
'require poll';
'require rpc';
var commitConfig=rpc.declare({object:'uci',method:'commit',params:['config']});
return view.extend({
 load: function() { return uci.load('sidestore-loopback'); },
 render: function() {
  var style = E('style', {}, '.lb{max-width:1600px;margin:auto}.lb-grid{display:grid;grid-template-columns:minmax(300px,35%) minmax(0,1fr);gap:16px}.lb-cards{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin:16px 0}.lb-card{background:var(--main-bg-color,#fff);border:1px solid #dce0e8;border-radius:9px;padding:18px;min-width:0}.lb-num{font-size:25px;font-weight:650;margin-top:8px}.lb .cbi-value{padding:7px 0!important;margin:0!important;align-items:flex-start!important}.lb .cbi-value-title{flex:0 0 96px!important;width:96px!important;padding-top:5px!important;text-align:left!important}.lb .cbi-value-field{margin-left:12px!important;flex:1 1 0!important;min-width:0!important}.lb input[type=text]{width:100%;max-width:100%;box-sizing:border-box}.lb .cbi-section{margin:0!important;padding:0!important;border:0!important;box-shadow:none!important}.lb-tools{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:12px 0}.lb-tools input[type=text]{flex:1;min-width:110px}.lb-tools button{flex:none;white-space:nowrap;width:auto!important;min-width:0!important;padding:6px 12px!important;height:34px!important;line-height:20px!important}.lb-tools{margin:10px 0!important}.lb th,.lb td{font-size:13px!important;padding:7px 8px!important}.lb-scroll{overflow:auto;max-height:374px}.lb table{width:100%;white-space:nowrap}.lb th,.lb td{padding:9px 8px;text-align:left}.lb small{color:#818895}.lb pre{white-space:pre-wrap;overflow-wrap:anywhere;max-height:350px;overflow:auto}.lb details{margin-top:16px}.lb button{cursor:pointer}@media(max-width:900px){.lb-grid{grid-template-columns:1fr}.lb-cards{grid-template-columns:repeat(2,1fr)}}');
  var m = new form.Map('sidestore-loopback');
  var s = m.section(form.NamedSection, 'settings', 'settings');
  var o = s.option(form.Flag, 'enabled', '启用回环');o.rmempty=false;o.default='0';
  o=s.option(form.Value,'target_ip','目标地址');o.datatype='ip4addr';o.rmempty=false;
  o=s.option(form.Value,'lan_iface','LAN 接口');o.rmempty=false;
  o=s.option(form.Value,'lan_cidr','LAN 网段');o.datatype='cidr4';o.rmempty=false;
  o=s.option(form.Value,'upstream_iface','上游接口');o.rmempty=true;o.placeholder='wan';o.description='可选。上层路由来的流量从这个接口进入（通常是 wan），留空则只处理 LAN 网段。';
  o=s.option(form.Value,'upstream_cidr','上游网段');o.datatype='cidr4';o.rmempty=true;o.placeholder='192.168.1.0/24';o.description='可选，需与上游接口同时填写；上层路由要把目标地址指到本机 WAN 口。';
  o=s.option(form.Flag,'access_log','记录访问');o.rmempty=false;o.default='0';
  o.description='限速记录，最多每秒 5 条。';
  var nums=['读取中','—','—','—'].map(function(v){return E('div',{'class':'lb-num'},v);});
  var cards=E('div',{'class':'lb-cards'},['运行状态','命中报文','回环流量','最近记录'].map(function(t,i){return E('div',{'class':'lb-card'},[E('small',{},t),nums[i]]);}));
  var body=E('tbody'),last=E('small',{style:'display:block;margin-top:12px;line-height:1.6'},''),error=E('div',{},'');
  var protocol=E('select',{},['全部协议','TCP','UDP','ICMP'].map(function(v){return E('option',{value:v},v);}));
  var ip=E('input',{type:'text',placeholder:'筛选 IP'}),auto=E('button',{'class':'cbi-button',type:'button'},'自动刷新：开启');
  var automatic=true;
  auto.addEventListener('click',function(ev){ev.preventDefault();automatic=!automatic;auto.textContent=automatic?'自动刷新：开启':'自动刷新：暂停';});
  var mode='access',lines=[];
  function logTime(line){
   var iso=line.match(/\b\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}/);
   if(iso)return iso[0].replace('T',' ');
   var m=line.match(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+(\d{1,2})\s+(\d{2}:\d{2}:\d{2})\s+(\d{4})\b/);
   if(m){var month=String(['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'].indexOf(m[1])+1).padStart(2,'0');return m[4]+'-'+month+'-'+m[2].padStart(2,'0')+' '+m[3];}
   return line.match(/\b\d{2}:\d{2}:\d{2}\b/)?.[0] || '—';
  }
  function cell(v){return E('td',{},v || '—');}
  function draw(){
   var rows=[];
   lines.slice().reverse().forEach(function(l){
    var access=l.indexOf('lan-loopback:')>=0;
    if((mode==='access')!==access)return;
    if(ip.value && l.indexOf(ip.value)<0)return;
    if(mode==='access'){
     function field(k){var x=l.match(new RegExp('(?:^|\\s)'+k+'=([^\\s]+)'));return x?x[1]:'';}
     var proto=field('PROTO');if(protocol.value!=='全部协议' && proto!==protocol.value)return;
     var time=l.match(/\b\d{2}:\d{2}:\d{2}\b/);
     rows.push(E('tr',{},[cell(logTime(l)),cell(field('SRC')),cell(proto),cell(field('SPT')),cell(field('DST')),cell(field('DPT'))]));
    } else rows.push(E('tr',{},[E('td',{colspan:6,style:'white-space:pre-wrap'},l)]));
   });
   body.replaceChildren.apply(body,rows.length?rows:[E('tr',{},[E('td',{colspan:6},mode==='access'?'暂无匹配记录；请确认已启用记录访问并保存应用。':'暂无运行日志')])]);
  }
  protocol.addEventListener('change',draw);ip.addEventListener('input',draw);
  function read(){
   return Promise.all([fs.exec('/etc/init.d/sidestore-loopback',['status']),fs.exec('/etc/init.d/sidestore-loopback',['logs'])]).then(function(r){
    if(r[0].code!==0 || r[1].code!==0)throw new Error('状态或日志读取失败');
    var text=r[0].stdout||'';
    var running=/^state=running$/m.test(text),enabled=/^enabled=1$/m.test(text);
    nums[0].textContent=running?(enabled?'运行中':'规则存在 / 配置停用'):(enabled?'已启用 / 未运行':'已停用');
    var cs=text.match(/counter packets (\d+) bytes (\d+)/g)||[],packets=0,bytes=0;
    cs.forEach(function(x){var m=x.match(/counter packets (\d+) bytes (\d+)/);packets+=Number(m[1]);bytes+=Number(m[2]);});
    nums[1].textContent=packets+' 包';nums[2].textContent=bytes>=1048576?(bytes/1048576).toFixed(1)+' MB':bytes>=1024?(bytes/1024).toFixed(1)+' KB':bytes+' B';
    lines=(r[1].stdout||'').split('\n').filter(Boolean);
    var recent=lines.filter(function(l){return l.indexOf('lan-loopback:')>=0;}).pop();var t=recent&&recent.match(/\b\d{2}:\d{2}:\d{2}\b/);nums[3].textContent=recent?logTime(recent):'—';
    last.textContent='最近读取 '+new Date().toLocaleTimeString()+' · 每 5 秒更新，访问日志可能稍有延迟';error.textContent='';draw();
   }).catch(function(e){error.textContent=e.message;});
  }
  return m.render().then(function(node){
   poll.add(function(){return automatic?read():Promise.resolve();},5);read();
   return E('div',{'class':'lb'},[style,E('h2',{},'LAN 回环'),E('small',{},'将指定目标地址的流量回送至请求设备。'),cards,
    E('div',{'class':'lb-grid'},[
     E('div',{'class':'lb-card'},[E('h3',{},'回环设置'),E('small',{},'保存并应用后生效'),node,E('small',{},'关闭并应用后移除本插件规则。')]),
     E('div',{'class':'lb-card'},[E('h3',{},'日志'),E('div',{'class':'lb-tools'},[
      E('button',{'class':'cbi-button',click:function(){mode='access';draw();}},'访问日志'),E('button',{'class':'cbi-button',click:function(){mode='runtime';draw();}},'运行日志'),protocol,ip,
      E('button',{'class':'cbi-button',click:read},'刷新'),auto]),error,
      E('div',{'class':'lb-scroll'},[E('table',{'class':'table'},[E('thead',{},[E('tr',{},['时间','来源 IP','协议','源端口','目标地址','目标端口'].map(function(t){return E('th',{},t);} ))]),body])]),last])])]);
  });
 },
 handleSaveApply:function(ev){return this.handleSave(ev).then(function(){return commitConfig('sidestore-loopback').then(function(result){if(result && result.result && result.result!==0)throw new Error('配置提交失败：'+result.result);});}).then(function(){return fs.exec('/etc/init.d/sidestore-loopback',['restart']);}).then(function(r){if(r.code!==0)throw new Error(r.stderr||'应用失败，请检查运行日志');window.location.reload();}).catch(function(e){ui.addNotification(null,E('p',{},e.message),'danger');});}
});
