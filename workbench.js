'use strict';
(() => {
  // 相对脚本定位工作台根目录，兼容 Pages 的 /12/ 前缀和各工具的独立路径。
  const root = new URL('.', document.currentScript.src);
  const icons = {
    home: '<rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/>',
    users: '<circle cx="9" cy="8" r="3.6"/><path d="M2 20v-1.4c0-3 2.7-5 7-5s7 2 7 5V20M16 4.6a3.5 3.5 0 0 1 0 6.8M17.7 14c2.8.8 4.3 2.4 4.3 5v1"/>',
    search: '<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5.5 5.5M7.4 12.1v-2m3.1 2V7.3m3.1 4.8V9"/>',
    arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>'
  };
  // 首页和各工具侧栏共用下列入口。这里只注册展示信息，不连接业务表。
  const tools = [
    {id:'voc', name:'用户洞察', path:'voc/', icon:'users',
     description:'按站点和 ASIN 采集买家评论，可选择是否包含变体评论。'},
    {id:'tool', name:'关键词作战中心', path:'tool/', icon:'search',
     description:'上传广告搜索词报表，分析美国站流量前 20 的关键词。'}
  ];
  const home = {id:'home', name:'工作台首页', path:'./', icon:'home'};
  const entries = [home, ...tools];
  function icon(name) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = icons[name];
    return svg;
  }
  function element(tag, className, text) {
    const item = document.createElement(tag);
    item.className = className;
    if (text) item.textContent = text;
    return item;
  }
  function link(entry, className) {
    const a = element('a', className);
    a.href = new URL(entry.path, root).href;
    return a;
  }
  function sidebar(active) {
    const aside = element('aside','wb-rail');
    const brand = link(home,'wb-brand');
    brand.setAttribute('aria-label','AI 工作台，返回首页');
    brand.innerHTML = '<svg width="34" height="34" viewBox="0 0 36 36" aria-hidden="true"><rect width="36" height="36" rx="10" fill="#2c64f5"/><path fill="#fff" d="M7 21h5v7H7zm8-6h5v13h-5zm8-6h5v19h-5z"/><path d="m7 15 8-7h-5" fill="none" stroke="#9eeaff" stroke-width="2.5"/></svg>AI 工作台';
    const nav = element('nav','wb-menu');
    nav.setAttribute('aria-label','工具切换');
    for (const entry of entries) {
      const item = link(entry,'wb-item');
      if (active === entry) item.setAttribute('aria-current','page');
      item.append(icon(entry.icon), entry.name);
      nav.append(item);
    }
    aside.append(brand, nav);
    return aside;
  }
  function showHome(main) {
    document.title = '首页 · AI 工作台';
    const cards = element('div','wb-cards');
    for (const tool of tools) {
      const card = link(tool,'wb-card');
      card.dataset.tool = tool.id;
      const tile = element('div','wb-tile');
      tile.append(icon(tool.icon));
      const enter = element('div','wb-enter','进入工具');
      enter.append(icon('arrow'));
      card.append(tile,element('h2','wb-name',tool.name),element('p','wb-summary',tool.description),enter);
      cards.append(card);
    }
    main.replaceChildren(element('h1','wb-title','我的工具'),cards);
  }
  function mount(id) {
    const current = entries.find(entry => entry.id === id);
    if (!current || document.querySelector('.wb-rail')) return;
    const header = document.querySelector('header .wrap');
    const title = element('div','wb-current',current.name);
    header.firstElementChild.replaceWith(title);
    document.body.classList.add('wb-page');
    document.body.prepend(sidebar(current));
    if (current === home) showHome(document.querySelector('main'));
  }
  window.AIWorkbench = {mount};
  if (document.body.dataset.page === 'voc') mount('voc');
})();
