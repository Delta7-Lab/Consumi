/* Pages "Guide" and "Privacy". They use only language.js. */
'use strict';

{
  const $ = (i) => document.getElementById(i),
    fromCode = location.search === '?tab', // the dialog for the code opens the guide in a new tab
    name = document.title,
    title = () => (document.title = T(name));
  title();
  $('lang').onclick = (e) => {
    const l = e.target.dataset.l;
    if (!l) return;
    useLanguage(l);
    title();
    try {
      localStorage.setItem(LANG_KEY, l);
    } catch (e) {}
  };
  // The app in the first tab still shows the code. Thus, close this tab and do not open the app again.
  $('gB').onclick = (e) => {
    if (!fromCode) return;
    e.preventDefault();
    close();
    setTimeout(() => location.assign('./'), 300); // if the browser does not close the tab
  };
  // The text changed its height. Go to the subject again.
  $(location.hash.slice(1))?.scrollIntoView();
}
