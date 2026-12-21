/* Login / Create-account UI. UI only: no backend.
   Wire your own auth by listening for the events below on #loginScreen:
     lv:signin  {detail:{username,password}}   lv:signup {detail:{name,username,password}}
     lv:google  {detail:{mode:'signin'|'signup'}}   lv:forgot {detail:{username}}
   Show a message with LoginUI.setMsg('loginError'|'signupMsg', text, isOk). */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var root = $('loginScreen');
  function emit(name, detail) { root.dispatchEvent(new CustomEvent(name, { detail: detail, bubbles: true })); }
  function setMsg(id, text, ok) { var e = $(id); e.textContent = text || ''; e.classList.toggle('info', !!ok); }
  function setTab(signup) {
    $('loginForm').style.display = signup ? 'none' : '';
    $('signupForm').style.display = signup ? '' : 'none';
    [['tabSignin', !signup], ['tabSignup', signup]].forEach(function (p) {
      var b = $(p[0]); b.classList.toggle('active', p[1]); b.setAttribute('aria-selected', p[1] ? 'true' : 'false');
    });
    setMsg('loginError', ''); setMsg('signupMsg', '');
  }
  $('tabSignin').onclick = function () { setTab(false); };
  $('tabSignup').onclick = function () { setTab(true); };
  $('loginForm').onsubmit = function (e) { e.preventDefault(); emit('lv:signin', { username: $('loginUsername').value.trim(), password: $('loginPassword').value }); };
  $('signupForm').onsubmit = function (e) { e.preventDefault(); emit('lv:signup', { name: $('signupName').value.trim(), username: $('signupEmail').value.trim(), password: $('signupPassword').value }); };
  $('googleLoginBtn').onclick = function () { emit('lv:google', { mode: 'signin' }); };
  $('googleSignupBtn').onclick = function () { emit('lv:google', { mode: 'signup' }); };
  $('forgotLink').onclick = function (e) { e.preventDefault(); emit('lv:forgot', { username: $('loginUsername').value.trim() }); };
  window.LoginUI = { setTab: setTab, setMsg: setMsg };
  // Demo behaviour so the page is not dead when opened alone; remove when wiring real auth.
  root.addEventListener('lv:signin', function () { setMsg('loginError', 'Demo only: connect your auth backend.'); });
  root.addEventListener('lv:signup', function () { setMsg('signupMsg', 'Demo only: connect your auth backend.', true); });
})();
