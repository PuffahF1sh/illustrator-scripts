/*
  UnifiedRenamer.jsx for Adobe Illustrator
  Description: A comprehensive script for batch renaming Artboards, Layers, and Objects.
  Synthesizes functionalities from:
  - BatchRenamer.jsx
  - RenameArtboardAsLayer.jsx
  - RenameArtboardAsTopObj.jsx
  - RenameArtboardAsSize.jsx
  - RenameLayerAsText.jsx
  - RenameItems.jsx

  Date: December, 2025
  Author: Synthesized by Antigravity
*/

//@target illustrator
app.preferences.setBooleanPreference('ShowExternalJSXWarning', false);

function main() {
  if (!/illustrator/i.test(app.name)) {
    alert('Wrong application\nRun script from Adobe Illustrator', 'Script error');
    return;
  }

  if (!app.documents.length) {
    alert('No documents\nOpen a document and try again', 'Script error');
    return;
  }

  var SCRIPT = {
    name: 'Unified Renamer',
    version: 'v1.0'
  };

  var CFG = {
    rows: 7,
    uiOpacity: .98,
    preview: true,
    isMac: /mac/i.test($.os),
  };

  var doc = app.activeDocument;

  // Data containers
  var absData = { items: doc.artboards, type: 'artboards' };
  var lyrsData = { items: doc.layers, type: 'layers' };
  var objsData = { items: app.selection.length ? app.selection : [], type: 'objects' };

  // Initialize state
  initData(absData);
  initData(lyrsData);
  initData(objsData);

  // UI
  var win = new Window('dialog', SCRIPT.name + ' ' + SCRIPT.version);
  win.orientation = 'column';
  win.alignChildren = ['fill', 'fill'];
  win.opacity = CFG.uiOpacity;

  // Tabs
  var tabPnl = win.add('tabbedpanel');
  tabPnl.alignChildren = ['fill', 'fill'];
  tabPnl.preferredSize.width = 400;

  var absTab = tabPnl.add('tab', undefined, 'Artboards');
  var lyrsTab = tabPnl.add('tab', undefined, 'Layers');
  var objsTab = tabPnl.add('tab', undefined, 'Objects');

  // Tab Contents
  var absUI = createTabUI(absTab, absData, [
    { name: 'Custom Name', key: 'custom', desc: 'Rename using manual input. Use {n} for original name, {nu} for counter.' },
    { name: 'Layer Name', key: 'layer', desc: 'Rename to match the layer of the first item on the artboard.' },
    { name: 'Top Object', key: 'topObj', desc: 'Rename to match the top-most object on the artboard.' },
    { name: 'Dimensions', key: 'size', desc: 'Rename to width x height (e.g. 1920x1080).' }
  ]);

  var lyrsUI = createTabUI(lyrsTab, lyrsData, [
    { name: 'Custom Name', key: 'custom', desc: 'Rename using manual input. Use {n} for original name, {nu} for counter.' },
    { name: 'Text Content', key: 'text', desc: 'Rename to match the content of the first text frame inside the layer.' }
  ]);

  var objsUI = createTabUI(objsTab, objsData, [
    { name: 'Custom Name', key: 'custom', desc: 'Rename using manual input. Use {n} for original name, {nu} for counter.' },
    { name: 'Parent Layer', key: 'parentLayer', desc: 'Rename to match the name of the object\'s parent layer.' },
    { name: 'Parent Symbol', key: 'parentSymbol', desc: 'Rename a symbol instance to match its symbol definition name.' }
  ]);

  // Footer Buttons
  var btnGrp = win.add('group');
  btnGrp.alignment = 'center';
  var cancel = btnGrp.add('button', undefined, 'Cancel', { name: 'cancel' });
  var ok = btnGrp.add('button', undefined, 'OK', { name: 'ok' });

  // Event Listeners
  cancel.onClick = win.close;
  ok.onClick = function () {
    processRenaming();
    win.close();
  };

  function processRenaming() {
    // Process Artboards
    if (absData.items.length > 0) applyRenaming(absData, absUI);
    // Process Layers
    if (lyrsData.items.length > 0) applyRenaming(lyrsData, lyrsUI);
    // Process Objects
    if (objsData.items.length > 0) applyRenaming(objsData, objsUI);
  }

  function createTabUI(tab, data, sources) {
    var ui = {};
    tab.alignChildren = ['fill', 'top'];

    // Source Selection
    var srcPnl = tab.add('panel', undefined, 'Source');
    srcPnl.orientation = 'column';
    srcPnl.alignChildren = ['left', 'top'];

    var radioGrp = srcPnl.add('group');
    radioGrp.orientation = 'row';

    ui.sourceRadios = [];

    // Description Text
    var descText = srcPnl.add('statictext', undefined, '', { multiline: true });
    descText.preferredSize.width = 350;
    descText.preferredSize.height = 40;

    for (var i = 0; i < sources.length; i++) {
      var rb = radioGrp.add('radiobutton', undefined, sources[i].name);
      rb.sourceKey = sources[i].key;
      rb.sourceDesc = sources[i].desc;

      if (i === 0) {
        rb.value = true;
        descText.text = sources[i].desc;
      }
      ui.sourceRadios.push(rb);

      rb.onClick = function () {
        descText.text = this.sourceDesc;
        updateUIState(ui);
      };
    }

    // Custom Name Input (Moved into Source Panel)
    ui.nameGrp = srcPnl.add('group');
    ui.nameGrp.orientation = 'row';
    ui.nameGrp.add('statictext', undefined, 'Name:');
    ui.nameInp = ui.nameGrp.add('edittext', undefined, '');
    ui.nameInp.preferredSize.width = 200;
    ui.nameInp.helpTip = 'Use {n} for original name, {nu} for number up';

    // Options
    var optPnl = tab.add('panel', undefined, 'Options');
    optPnl.orientation = 'column';
    optPnl.alignChildren = ['fill', 'top'];

    // Find & Replace
    var frGrp = optPnl.add('group');
    frGrp.add('statictext', undefined, 'Find:');
    ui.findInp = frGrp.add('edittext', undefined, '');
    ui.findInp.preferredSize.width = 80;

    // Regex Dropdown
    var regexList = ['Select Regex...', '^.*$', '\\d+', '\\s+', '^[a-z]', '^[A-Z]'];
    var regexDdl = frGrp.add('dropdownlist', undefined, regexList);
    regexDdl.selection = 0;
    regexDdl.preferredSize.width = 20;
    regexDdl.onChange = function () {
      if (this.selection.index > 0) {
        ui.findInp.text = this.selection.text;
        this.selection = 0;
      }
    };

    frGrp.add('statictext', undefined, 'Replace:');
    ui.replaceInp = frGrp.add('edittext', undefined, '');
    ui.replaceInp.preferredSize.width = 80;

    // Regex Help
    var regexHelp = optPnl.add('statictext', undefined, 'Regex Help: ^ Start | $ End | . Any char | * 0+ | + 1+ | \\d Digit | \\s Space');
    regexHelp.graphics.font = ScriptUI.newFont(regexHelp.graphics.font.name, 'Regular', regexHelp.graphics.font.size - 2);
    regexHelp.enabled = false; // Make it look like a label/hint

    // Prefix / Suffix
    var psGrp = optPnl.add('group');
    psGrp.add('statictext', undefined, 'Prefix:');
    ui.prefixInp = psGrp.add('edittext', undefined, '');
    ui.prefixInp.preferredSize.width = 80;
    psGrp.add('statictext', undefined, 'Suffix:');
    ui.suffixInp = psGrp.add('edittext', undefined, '');
    ui.suffixInp.preferredSize.width = 80;

    updateUIState(ui);
    return ui;
  }

  function updateUIState(ui) {
    var isCustom = false;
    for (var i = 0; i < ui.sourceRadios.length; i++) {
      if (ui.sourceRadios[i].value && ui.sourceRadios[i].sourceKey === 'custom') {
        isCustom = true;
        break;
      }
    }
    // Toggle visibility instead of just enabled
    ui.nameGrp.visible = isCustom;
  }

  function initData(dataObj) {
    dataObj.state = [];
    for (var i = 0; i < dataObj.items.length; i++) {
      dataObj.state.push({
        originalName: dataObj.items[i].name
      });
    }
  }

  function applyRenaming(data, ui) {
    var sourceKey = 'custom';
    for (var i = 0; i < ui.sourceRadios.length; i++) {
      if (ui.sourceRadios[i].value) {
        sourceKey = ui.sourceRadios[i].sourceKey;
        break;
      }
    }

    var customName = ui.nameInp.text;
    var findStr = ui.findInp.text;
    var replaceStr = ui.replaceInp.text;
    var prefix = ui.prefixInp.text;
    var suffix = ui.suffixInp.text;

    for (var i = 0; i < data.items.length; i++) {
      var item = data.items[i];
      var newName = '';

      // 1. Determine Base Name
      switch (sourceKey) {
        case 'custom':
          newName = customName || item.name;
          // Simple placeholder replacement
          newName = newName.replace(/{n}/g, item.name);
          newName = newName.replace(/{nu}/g, padZero(i + 1, 3));
          break;
        case 'layer': // Artboard -> Layer Name
          if (data.type === 'artboards') {
            doc.artboards.setActiveArtboardIndex(i);
            doc.selectObjectsOnActiveArtboard();
            if (app.selection.length > 0) {
              newName = getTopLayer(app.selection[0]).name;
            } else {
              newName = item.name; // Fallback
            }
            app.selection = null;
          }
          break;
        case 'topObj': // Artboard -> Top Object
          if (data.type === 'artboards') {
            doc.artboards.setActiveArtboardIndex(i);
            doc.selectObjectsOnActiveArtboard();
            if (app.selection.length > 0) {
              newName = getName(app.selection[0]);
            } else {
              newName = item.name;
            }
            app.selection = null;
          }
          break;
        case 'size': // Artboard -> Dimensions
          if (data.type === 'artboards') {
            var rect = item.artboardRect;
            var w = Math.abs(rect[2] - rect[0]);
            var h = Math.abs(rect[1] - rect[3]);
            newName = Math.round(w) + 'x' + Math.round(h);
          }
          break;
        case 'text': // Layer -> Text Content
          if (data.type === 'layers') {
            var tfs = getTextFrames(item.pageItems);
            if (tfs.length > 0) {
              newName = tfs[0].contents;
            } else {
              newName = item.name;
            }
          }
          break;
        case 'parentLayer': // Object -> Parent Layer
          if (data.type === 'objects') {
            newName = getTopLayer(item).name;
          }
          break;
        case 'parentSymbol': // Object -> Parent Symbol
          if (data.type === 'objects' && item.typename === 'SymbolItem') {
            newName = item.symbol.name;
          } else {
            newName = item.name;
          }
          break;
      }

      // 2. Apply Find/Replace
      if (findStr) {
        try {
          var regex = new RegExp(findStr, 'g');
          newName = newName.replace(regex, replaceStr);
        } catch (e) {
          // Fallback for invalid regex
          newName = newName.split(findStr).join(replaceStr);
        }
      }

      // 3. Apply Prefix/Suffix
      newName = prefix + newName + suffix;

      // 4. Set Name
      item.name = newName;
    }
  }

  // Helpers
  function getTopLayer(item) {
    if (item.parent.typename === 'Document') return item;
    return getTopLayer(item.parent);
  }

  function getName(item) {
    if (item.typename === 'TextFrame' && !item.name && item.contents) return item.contents;
    return item.name || item.typename;
  }

  function getTextFrames(coll) {
    var tfs = [];
    for (var i = 0; i < coll.length; i++) {
      if (/text/i.test(coll[i].typename)) tfs.push(coll[i]);
      else if (/group/i.test(coll[i].typename)) tfs = tfs.concat(getTextFrames(coll[i].pageItems));
    }
    return tfs;
  }

  function padZero(num, size) {
    var s = num + "";
    while (s.length < size) s = "0" + s;
    return s;
  }

  win.center();
  win.show();
}

try {
  main();
} catch (e) {
  alert(e);
}
