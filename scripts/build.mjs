import { readFile, writeFile, access, mkdir, cp } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(await readFile(path.join(root, 'site.json'), 'utf8'));
const esc = (value = '') => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function url(value) {
  if (!value) return '';
  if (/^https?:\/\//i.test(value)) {
    const parsed = new URL(value);
    if (!parsed.hostname || parsed.username || parsed.password) throw new Error(`Invalid URL: ${value}`);
    return esc(parsed.href);
  }
  if (/^(\.\/)?assets\/[a-z0-9_./% -]+$/i.test(value) && !value.includes('..')) return esc(value);
  throw new Error(`Use an https:// URL or a relative assets/ path: ${value}`);
}

const paths = {
  building: '<path d="M3 21h18M5 21V5l7-3 7 3v16M9 8h.01M15 8h.01M9 12h.01M15 12h.01M10 21v-5h4v5"/>',
  school: '<path d="m3 9 9-6 9 6H3ZM4 21h16M6 10v11M10 10v11M14 10v11M18 10v11"/>',
  email: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  scholar: '<path d="m2 9 10-5 10 5-10 5L2 9Zm4 2v6c4 3 8 3 12 0v-6M22 9v7"/>',
  github: '<path d="M9 19c-4 1-4-2-6-2m12 4v-3.4a3 3 0 0 0-.8-2.3c2.6-.3 5.3-1.3 5.3-6A4.7 4.7 0 0 0 18.2 6 4.4 4.4 0 0 0 18 2.8S17 2.5 14.5 4a12 12 0 0 0-5 0C7 2.5 6 2.8 6 2.8A4.4 4.4 0 0 0 5.8 6a4.7 4.7 0 0 0-1.3 3.3c0 4.7 2.7 5.7 5.3 6A3 3 0 0 0 9 17.6V21"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20.9 13.3A9 9 0 0 1 10.7 3.1a9 9 0 1 0 10.2 10.2Z"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
};
const icon = name => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;

if (!data.name?.trim()) throw new Error('name is required.');
if (data.email && !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(data.email)) throw new Error('Enter a valid email address, or leave email empty.');
if (data.siteUrl && !/^https?:\/\//i.test(data.siteUrl)) throw new Error('siteUrl must start with https://.');
for (const asset of [data.photo, ...data.experience.map(item => item.logo)]) {
  if (asset && !/^https?:\/\//i.test(asset)) {
    url(asset);
    await access(path.join(root, asset));
  }
}
const emailUrl = data.email ? `mailto:${esc(data.email)}` : '';
const linked = (href, text, className = '') => `<a${className ? ` class="${className}"` : ''} href="${url(href)}" target="_blank" rel="noopener noreferrer">${esc(text)}</a>`;
const profileLink = (kind, text, href) => href ? `<li>${icon(kind)}${linked(href, text)}</li>` : '';
const photo = `<img class="profile-photo" src="${url(data.photo)}" alt="Portrait of ${esc(data.name)}" width="180" height="180">`;

// Allow emphasis and links in prose, escaping all other markup.
function richText(value) {
  const tokens = /\*\*([^*]+)\*\*|\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g;
  let html = '', index = 0;
  for (const match of value.matchAll(tokens)) {
    html += esc(value.slice(index, match.index));
    html += match[1] ? `<strong>${esc(match[1])}</strong>` : linked(match[3], match[2]);
    index = match.index + match[0].length;
  }
  return html + esc(value.slice(index));
}

const research = data.researchInterests?.length ? `<section id="research" class="section" aria-labelledby="research-title">
  <div class="section-heading"><h2 id="research-title">Research Interests</h2></div>
  <ul class="research-list">${data.researchInterests.map(item => `<li>${richText(item)}</li>`).join('')}</ul>
</section>` : '';

const news = data.news.length ? `<section id="news" class="section news-section" aria-labelledby="news-title">
  <div class="section-heading"><h2 id="news-title">News</h2></div>
  <ul class="news-list">${data.news.map(item => `<li>
    <span class="news-date">${esc(item.date)}</span>
    <span>${richText(item.text)}</span>
  </li>`).join('')}</ul>
</section>` : '';

function authorList(paper) {
  return paper.authors.map((name, index) => {
    const displayName = name === data.name ? `<strong>${esc(name)}</strong>` : esc(name);
    const marker = index < paper.equalContributors ? '<sup title="Equal contribution">*</sup>' : '';
    return `<span class="author">${displayName}${marker}</span>`;
  }).join(', ');
}

function paperRow(paper) {
  const links = Object.entries(paper.links).map(([label, href]) => linked(href, label, 'paper-link')).join('');
  return `<article class="publication" data-type="${esc(paper.type)}">
    <div class="publication-marker"><span>${esc(paper.year)}</span></div>
    <div class="publication-text">
      <h3>${linked(paper.links.Paper, paper.title)}</h3>
      <p class="authors">${authorList(paper)}</p>
      <p class="venue"><span>${esc(paper.venue)}</span><span aria-hidden="true">·</span><span>${esc(paper.type)}</span></p>
      <div class="paper-actions">${links}</div>
    </div>
  </article>`;
}

const publicationTypes = [...new Set(data.publications.map(p => p.type))];
const publications = data.publications.length ? `<section id="publications" class="section publications-section" aria-labelledby="publications-title">
  <div class="section-heading">
    <h2 id="publications-title">${esc(data.publicationsTitle)}</h2>
    ${data.scholar ? linked(data.scholar, 'Full list on Scholar', 'section-link') : ''}
  </div>
${publicationTypes.length > 1 ? `  <div class="publication-tools" hidden>
    <div class="publication-filters" role="group" aria-label="Filter publications">
      <button class="filter-button active" type="button" data-filter="all" aria-pressed="true">All</button>
      ${publicationTypes.map(type => `<button class="filter-button" type="button" data-filter="${esc(type)}" aria-pressed="false">${esc(type)}</button>`).join('')}
    </div>
    <span class="publication-count" aria-live="polite">${data.publications.length} publications</span>
  </div>` : ''}
  <div class="publication-list">${data.publications.map(paperRow).join('')}</div>
  ${data.publications.some(p => p.equalContributors) ? '<p class="contribution-note">* Equal contribution</p>' : ''}
</section>` : '';

const experience = data.experience.length ? `<section id="experience" class="section experience-section" aria-labelledby="experience-title">
  <div class="section-heading">
    <h2 id="experience-title">Experience</h2>
  </div>
  <div class="experience-list">${data.experience.map(item => `<article class="experience-item">
    <div class="experience-logo"><img src="${url(item.logo)}" alt="" width="80" height="80" loading="lazy" decoding="async"></div>
    <div class="experience-copy">
      <h3>${esc(item.title)}</h3>
      <p class="experience-organization">${item.organizationUrl ? linked(item.organizationUrl, item.organization) : esc(item.organization)}</p>
      <p class="experience-period">${esc(item.period)}</p>
    </div>
  </article>`).join('')}</div>
</section>` : '';

const navigation = [
  ['about', 'About'],
  ...(research ? [['research', 'Research']] : []),
  ...(news ? [['news', 'News']] : []),
  ...(publications ? [['publications', 'Publications']] : []),
  ...(experience ? [['experience', 'Experience']] : []),
];

const pageTitle = `${data.name}${data.pronunciation ? ` (${data.pronunciation})` : ''} - Homepage`;
const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light dark">
  <meta name="description" content="${esc(data.description)}">
  <meta property="og:title" content="${esc(pageTitle)}">
  <meta property="og:description" content="${esc(data.description)}">
  <meta property="og:type" content="website">
  ${data.siteUrl ? `<link rel="canonical" href="${url(data.siteUrl)}"><meta property="og:url" content="${url(data.siteUrl)}">` : ''}
  <title>${esc(pageTitle)}</title>
  <link rel="icon" type="image/svg+xml" href="./assets/favicon.svg">
  <link rel="stylesheet" href="./assets/style.css">
  <script src="./assets/theme.js"></script>
  <script src="./assets/main.js" defer></script>
</head>
<body id="top">
  <a class="skip-link" href="#main">Skip to content</a>
  <header class="masthead">
    <div class="masthead-inner">
      <a class="site-name" href="#top">${esc(data.name)}</a>
      <div class="header-controls">
        <nav class="main-navigation" id="navigation" aria-label="Main navigation">${navigation.map(([id, label], i) => `<a href="#${id}"${i === 0 ? ' class="active" aria-current="location"' : ''}>${label}</a>`).join('')}</nav>
        <button class="theme-button icon-button" type="button" aria-label="Switch to dark theme" hidden><span class="moon-icon">${icon('moon')}</span><span class="sun-icon">${icon('sun')}</span></button>
        <button class="menu-button icon-button" type="button" aria-label="Open navigation" aria-expanded="false" aria-controls="navigation" hidden>${icon('menu')}</button>
      </div>
    </div>
  </header>

  <div class="page-layout">
    <aside class="profile" aria-label="Profile">
      ${photo}
      <div class="profile-copy">
        <h2 class="profile-name">${esc(data.name)}</h2>
        ${data.pronunciation ? `<p class="profile-pronunciation" lang="zh-CN">${esc(data.pronunciation)}</p>` : ''}
        <p class="profile-role">${esc(data.role)}</p>
        <ul class="profile-details">
          ${data.department ? `<li>${icon('school')}<span>${data.departmentUrl ? linked(data.departmentUrl, data.department) : esc(data.department)}</span></li>` : ''}
          ${data.institution ? `<li>${icon('building')}<span>${data.institutionUrl ? linked(data.institutionUrl, data.institution) : esc(data.institution)}</span></li>` : ''}
        </ul>
        <ul class="profile-links" aria-label="Academic profiles">
          ${data.email ? `<li>${icon('email')}<a href="${emailUrl}">Email</a></li>` : ''}
          ${profileLink('scholar', 'Scholar', data.scholar)}
          ${profileLink('github', 'GitHub', data.github)}
        </ul>
      </div>
    </aside>

    <main id="main" tabindex="-1">
      <section id="about" class="about-section" aria-labelledby="about-title">
        <h1 id="about-title">About me</h1>
        <div class="biography">${(data.about || []).map(p => `<p>${richText(p)}</p>`).join('')}</div>
      </section>
      ${research}
      ${news}
      ${publications}
      ${experience}
    </main>
  </div>

  <footer class="site-footer"><div class="footer-inner"><p>© ${new Date().getUTCFullYear()} ${esc(data.name)}<span class="footer-separator">·</span><span>Updated ${esc(data.updated)}</span></p><p>Design inspired by ${linked('https://github.com/academicpages/academicpages.github.io', 'Academic Pages')}</p></div></footer>
</body>
</html>
`;

await writeFile(path.join(root, 'index.html'), html);
await mkdir(path.join(root, 'dist'), { recursive: true });
await writeFile(path.join(root, 'dist', 'index.html'), html);
await cp(path.join(root, 'assets'), path.join(root, 'dist', 'assets'), {
  recursive: true, filter: source => !path.basename(source).startsWith('.'),
});
await writeFile(path.join(root, 'dist', '.nojekyll'), '');
console.log(`Built index.html for ${data.name}. No dependencies required.`);
