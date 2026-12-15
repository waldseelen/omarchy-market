const assert=require('node:assert/strict');
const local='a'.repeat(40), remote='b'.repeat(40);
const refresh={ pluginId:'test.plug',pluginName:'Refreshed',kinds:[],active:false };
function ctx(opts={}) {
  const searchField=null, queued=[], managementProc={running:false};
  const root={operationRunning:false,installedRequestParsed:true,pendingValidatedOperation:null,pluginDir:'/safe/plugin',refreshInstalled(){this.refreshed=true},installedPluginById(id){return this.lookup ?? (id===refresh.pluginId?refresh:null)},...opts};
  const Qt={callLater(fn){queued.push(fn)}}, MarketplaceModel={pluginIdIsSafe:id=>/^[a-z.]+$/.test(id),shortCommit:c=>c.slice(0,7)};
  // Execute the actual QML function bodies with mocked UI and process boundaries.
  const qml = require('node:fs').readFileSync(require('node:path').join(__dirname,'..','Market.qml'),'utf8');
  const names = ['updateCommitPairIsValid','requestManagementAction','confirmPendingAction',
    'completeManagementValidation','runManagementAction','confirmationMessage','cancelInstall','close'];
  for (const name of names) {
    const begin = qml.indexOf('  function ' + name + '(');
    assert.notEqual(begin,-1,'Missing QML function: '+name);
    const end = qml.indexOf('\n  }',begin);
    assert.notEqual(end,-1,'Unterminated QML function: '+name);
    root[name] = new Function('root','Qt','MarketplaceModel','managementProc','searchField','MarketplaceSession',
      'return (' + qml.slice(begin,end+4) + ');')(root,Qt,MarketplaceModel,managementProc,searchField,{});
  }
  return {root,managementProc,go(){while(queued.length) queued.shift()()}};
}
function open(root){root.requestManagementAction('update',{...refresh,localCommit:local,remoteCommit:remote});}
{
const {root,managementProc,go}=ctx();open(root);assert.match(root.confirmationMessage(),/aaaaaaa → bbbbbbb/);
root.confirmPendingAction();
assert.equal(root.pendingUpdateLocalCommit,'');assert.equal(root.pendingValidatedOperation.remoteCommit,remote);
root.completeManagementValidation(0);go();
assert.deepEqual(managementProc.command,['bash','/safe/plugin/plugin-update-checked',refresh.pluginId,local,remote]);
assert.equal(managementProc.running,true);
}
{
const {root,managementProc}=ctx();root.requestManagementAction('update',refresh);assert.equal(root.installConfirmOpen,undefined);
root.runManagementAction('update',refresh,local,'bad');assert.equal(managementProc.running,false);
}
{
const {root,managementProc,go}=ctx({lookup:{...refresh,active:true}});open(root);root.confirmPendingAction();root.completeManagementValidation(0);go();assert.equal(managementProc.running,false);
}
{
const {root,managementProc,go}=ctx();open(root);root.confirmPendingAction();root.completeManagementValidation(1);go();assert.equal(managementProc.running,false);assert.equal(root.pendingValidatedOperation,null);
}
{
const {root,managementProc,go}=ctx();open(root);root.cancelInstall();root.confirmPendingAction();root.completeManagementValidation(0);go();assert.equal(managementProc.running,false);
}
{
const {root,managementProc,go}=ctx();root.requestManagementAction('remove',refresh);
root.confirmPendingAction();root.completeManagementValidation(0);go();
assert.deepEqual(managementProc.command,['bash','/safe/plugin/plugin-remove-checked',refresh.pluginId]);
}
console.log('6 update and neighboring action checks passed, no commands executed');