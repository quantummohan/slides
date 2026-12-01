/* ================================================================ wiring + boot */
$('.choice[data-act="code"]').addEventListener('click', () => Editor.open({ isNew: true, text: '' }));
$('#nv-prev').onclick = () => Player.go(-1);
$('#nv-next').onclick = () => Player.go(1);
$('#nv-skip-prev').onclick = () => Player.skip(-1);
$('#nv-skip-next').onclick = () => Player.skip(1);
$('#nv-laser').onclick = () => toggleLaser();
$('#nv-full').onclick = toggleFullscreen;
$('#nv-gear').onclick = openSettings;
$('#nv-help').onclick = () => toggleHelp();
$('#ov-helpbtn').onclick = () => toggleHelp();
$('#ed-helpbtn').onclick = () => toggleHelp();
$('#nv-count').onclick = () => Overview.toggle();
$('#nv-edit').onclick = editCurrent;
$('#nv-notes').onclick = toggleNotes;
$('#home-gear').onclick = openSettings;

