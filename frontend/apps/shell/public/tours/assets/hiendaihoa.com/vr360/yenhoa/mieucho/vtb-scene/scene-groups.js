(function(){
'use strict';
const DATA={
  "version": 1,
  "groups": [
    {
      "id": "scene_group_1",
      "name": "Scene Group 1",
      "description": "",
      "icon": "",
      "color": "",
      "order": 0,
      "sceneIds": [
        "scene_s1",
        "scene_s3",
        "scene_s6",
        "scene_s4",
        "scene_s2"
      ]
    }
  ],
  "sceneToGroup": {}
};
const GROUPS=new Map((DATA.groups||[]).map(function(g){return [String(g.id),g]}));
const SCENE_TO_GROUP=DATA.sceneToGroup||{};
function list(){return Array.from(GROUPS.values()).slice().sort(function(a,b){return Number(a.order||0)-Number(b.order||0)||String(a.name||'').localeCompare(String(b.name||''))})}
function get(id){return GROUPS.get(String(id||''))||null}
function exists(id){return GROUPS.has(String(id||''))}
function ofScene(sceneId){var id=SCENE_TO_GROUP[String(sceneId||'')];return id?get(id):null}
function scenes(groupId){var g=get(groupId);return g&&Array.isArray(g.sceneIds)?g.sceneIds.slice():[]}
function contains(groupId,sceneId){var g=ofScene(sceneId);return !!g&&g.id===String(groupId||'')}
const api={version:1,list:list,get:get,exists:exists,ofScene:ofScene,scenes:scenes,contains:contains,data:DATA};
window.SceneGroup=api;
window.vtbSceneGroup=api;
window.dispatchEvent(new CustomEvent('vtb-scene-group-ready',{detail:{groups:DATA.groups.length,scenes:Object.keys(SCENE_TO_GROUP).length}}));
})();