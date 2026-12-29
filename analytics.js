/* Optional, first-party-controlled analytics for TopDeals73.
   No ad pixels, cross-site IDs, or tracking before a visitor opts in. */
(() => {
  'use strict';
  const KEY='topdeals73_analytics_choice_v1', HOST='gbugiel73.github.io', ROOT='/topdeals73/';
  const WEBSITE='e87c9719-20ca-4628-951a-adfcf61a538b';
  const production=location.protocol==='https:' && location.hostname===HOST && location.pathname.startsWith(ROOT);
  const blocked=()=>navigator.globalPrivacyControl===true || navigator.doNotTrack==='1' || window.doNotTrack==='1';
  const getChoice=()=>{try{return localStorage.getItem(KEY)}catch{return null}};
  const allowed=()=>production && !blocked() && getChoice()==='allow';
  let loaded=false;
  const isQA=new URLSearchParams(location.search).get('td_test')==='qa';
  const privacyUrl=production?ROOT+'privacy.html':(document.querySelector('a[href$="privacy.html"]')?.getAttribute('href')||'privacy.html');
  const wasPrivacy=location.pathname.endsWith('/privacy.html');
  const makeButton=(label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.className='td-analytics-button';b.addEventListener('click',fn);return b};
  const style=document.createElement('style');
  style.textContent='.td-analytics-notice{display:flex;gap:12px;align-items:center;flex-wrap:wrap;padding:12px max(4%,16px);background:#f3efe7;color:#223b31;font-size:14px;line-height:1.4;border-bottom:1px solid #d5d9d1}.td-analytics-notice p{flex:1 1 260px;margin:0}.td-analytics-notice a,.td-analytics-settings{text-decoration:underline;text-underline-offset:3px}.td-analytics-actions{display:flex;gap:8px;flex-wrap:wrap}.td-analytics-button{border:1px solid #335447;background:#fff;color:#17372c;font:inherit;font-weight:600;border-radius:4px;padding:8px 12px;cursor:pointer}.td-analytics-button:focus-visible,.td-analytics-settings:focus-visible{outline:2px solid #9c6a2e;outline-offset:3px}.td-analytics-settings{background:transparent;color:inherit;font:inherit;border:none;cursor:pointer;padding:3px 0}.td-analytics-notice[hidden]{display:none!important}';
  document.head.append(style);
  const notice=document.createElement('aside');notice.className='td-analytics-notice';notice.id='td-analytics-notice';notice.setAttribute('aria-label','Optional website analytics');
  const desc=document.createElement('p');desc.textContent='Optional website statistics help us improve our guides. Umami measures pages viewed, referral sources, device and Amazon button clicks; no advertising pixels. ';
  const more=document.createElement('a');more.href=privacyUrl;more.textContent='Privacy details';desc.append(more);
  const actions=document.createElement('div');actions.className='td-analytics-actions';notice.append(desc,actions);
  function beforeSend(type,payload){
    if(!allowed()||wasPrivacy)return false;
    const out={...payload};
    // Drop all query strings, fragments, distinct IDs and full external referrer paths.
    if(typeof out.url==='string'){try{out.url=new URL(out.url,location.origin).pathname}catch{return false}}
    if(typeof out.referrer==='string'&&out.referrer){try{out.referrer=new URL(out.referrer,location.origin).origin}catch{out.referrer=''}}
    delete out.distinctId;delete out.sessionData;
    return out;
  }
  window.topDealsAnalyticsBeforeSend=beforeSend;
  function start(){
    if(loaded||!allowed()||wasPrivacy)return;
    loaded=true;
    const s=document.createElement('script');s.src='https://cloud.umami.is/script.js';s.async=true;s.referrerPolicy='no-referrer';
    s.setAttribute('data-website-id',WEBSITE);s.setAttribute('data-domains',HOST);s.setAttribute('data-exclude-search','true');s.setAttribute('data-exclude-hash','true');s.setAttribute('data-do-not-track','true');s.setAttribute('data-salt-rotation','daily');s.setAttribute('data-before-send','topDealsAnalyticsBeforeSend');
    if(isQA)s.setAttribute('data-tag','internal-qa');
    document.head.append(s);
  }
  function choose(choice){
    try{localStorage.setItem(KEY,choice)}catch{return}
    notice.hidden=true;
    updateSettings();
    if(choice==='allow')start();
  }
  function reveal(){notice.hidden=false;notice.scrollIntoView({block:'nearest'});actions.querySelector('button')?.focus()}
  actions.append(makeButton('Allow statistics',()=>choose('allow')),makeButton('No thanks',()=>choose('deny')));
  if(blocked()){desc.textContent='Statistics are disabled because your browser has a privacy preference enabled.';actions.hidden=true}
  const head=document.querySelector('.announcement')||document.querySelector('.site-header');
  if(head)head.insertAdjacentElement('afterend',notice);else document.body.prepend(notice);
  notice.hidden=!!getChoice()||blocked();
  const footer=document.querySelector('.site-footer');
  const setting=makeButton('',reveal);setting.id='td-analytics-settings';setting.className='td-analytics-settings';
  function updateSettings(){setting.textContent='Analytics preferences ('+(allowed()?'on':'off')+')'}
  updateSettings();
  if(footer)footer.append(setting);else document.body.append(setting);
  if(wasPrivacy){
    const prefs=document.getElementById('td-privacy-controls');
    if(prefs)prefs.append(makeButton('Change analytics preference',reveal));
  }
  document.addEventListener('click',event=>{
    if(!allowed()||!window.umami||wasPrivacy||!event.isTrusted)return;
    const el=event.target?.closest?.('a[href]');
    if(!el)return;
    let dest;try{dest=new URL(el.href)}catch{return}
    if(dest.hostname!=='www.amazon.co.uk'||!/^\/dp\/[A-Z0-9]{10}$/.test(dest.pathname)||!dest.searchParams.get('tag'))return;
    const position=el.closest('#everyday-use')?'after_photos':el.closest('.vax-bottom')?'bottom':'catalogue';
    const asin=dest.pathname.slice(4);
    window.umami.track('amazon_click',{asin,position});
  },true);
  start();
})();