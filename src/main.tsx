import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowUpRight, ArrowRight, BookOpen, Check, Compass, Download, ExternalLink, Flame, Layers3, LayoutGrid, LockKeyhole, Map, Maximize, Menu, Minus, Plus, Search, Shield, Sprout, Truck, Upload, UserRound, X } from 'lucide-react';
import './styles.css';
import ruralPortrait from './rural-ukraine-portrait.jpg';
import seatedPortrait from './seated-photographer-portrait.jpg';

type Category = 'fire' | 'logistics' | 'war' | 'other';
type Status = 'planned' | 'in-progress' | 'complete';
type Course = { id: string; title: string; url: string; kind: string; duration: string; focus: string; plannedFinish: number | null; credential: string; prerequisiteStatus: string };
type StudyBlock = { course: string; minutes: number; finish: boolean; focus?: string; review?: boolean };
type Project = { day: number; endDay?: number; short: string; title: string; format: string; categories: Category[]; topic: string; deliverable: string; scope: string; metric: string; practice: string; steps: string[]; dependencies: number[]; learn: [string,string][]; study: StudyBlock[]; studyMinutes: number; buildMinutes: number[]; data: [string,string][]; check: string; gate: string; mode: string };
type Progress = { day: number; status: Status; published: number; summary: string; notes?: string; artifact_url: string; repo_url: string; evidence_url: string; updated_at?: string };
type CourseProgress = { id: string; status: Status; credential_url: string; completed_at: string };
type Portfolio = { plan: { days: Project[]; courses: Course[]; phases: {title:string;range:string;skill:string}[]; studyTotalMinutes:number }; progress:Progress[]; courseProgress:CourseProgress[]; owner:boolean };
const EventPlanner = React.lazy(() => import('./EventPlanner'));
const requestedPlanner = new URLSearchParams(location.search).get('owner') === 'events';

type View = 'overview' | 'projects' | 'roadmap' | 'learning' | 'about';
const labels: Record<Category,string> = {fire:'Fire',logistics:'Logistics',war:'Conflict',other:'Conservation'};
const colors: Record<Category,string> = {fire:'#dd672f',logistics:'#ca9e39',war:'#3c6a50',other:'#a18c6b'};
const icons = {fire:Flame,logistics:Truck,war:Shield,other:Sprout};
const statusNames = {planned:'Planned','in-progress':'In progress',complete:'Complete'};
const preliminaryProjects: {id:string; title:string; summary:string; categories:Category[]; mapLabel:string; mapUrl:string; sourceUrl:string; hidden?:boolean}[] = [
  {
    id: 'boise-fire-archive',
    title: 'Boise Fire Archive',
    summary: 'Replay wildfire operations across Idaho, Oregon, and Washington from July through September 2026. Follow aircraft alongside dated fire perimeters, smoke, wind, and published crew work areas.',
    categories: ['fire'],
    mapLabel: 'Open wildfire map',
    mapUrl: 'https://boise-fire-archive.onrender.com/',
    sourceUrl: 'https://github.com/elijahrha-micro1/boise-fire-archive',
  },
  {
    id: 'hormuz-maritime-replay',
    hidden: true,
    title: 'Hormuz Maritime Replay',
    summary: 'Replay the 2026 disruption to commercial shipping through the Strait of Hormuz. Compare port traffic against pre-conflict averages and explore archived incident reports and seafarer evacuations.',
    categories: ['logistics', 'war'],
    mapLabel: 'Open Hormuz replay',
    mapUrl: 'https://hormuz-maritime-pilot.onrender.com/',
    sourceUrl: 'https://github.com/elijahrha-micro1/hormuz-maritime-pilot',
  },
];
const listedPreliminaryProjects = preliminaryProjects.filter(project => !project.hidden);
const dayRange = (project: Project) => project.endDay ? `${project.day}–${project.endDay}` : String(project.day);
const dayLabel = (project: Project) => `${project.endDay ? 'Days' : 'Day'} ${dayRange(project)}`;
const empty = (day:number):Progress => ({day,status:'planned',published:0,summary:'',notes:'',artifact_url:'',repo_url:'',evidence_url:''});
const cleanTitle = (title:string) => title.replace(/^(FEMA|NWCG)\s+[A-Z]+-[\d.A-Z]+:\s*/, '').replace(/ \(Online\).*$/, '');
const minutes = (value:number) => value >= 60 ? `${Math.floor(value/60)}h${value%60 ? ` ${value%60}m` : ''}` : `${value}m`;
const isLegacyBioLink = (view: string | null, hash: string) => (view === null || view === 'overview') && hash === '#about';
const viewFromUrl = (): View => {
  const value = new URLSearchParams(location.search).get('view');
  if (isLegacyBioLink(value, location.hash)) return 'about';
  return ['overview', 'projects', 'roadmap', 'learning', 'about'].includes(value ?? '') ? value as View : 'overview';
};
const blend = (categories:Category[]) => categories.length===1 ? colors[categories[0]] : `linear-gradient(110deg, ${categories.map(c=>colors[c]).join(', ')})`;
const categoryStyle = (categories:Category[]) => ({'--category':colors[categories[0]],'--blend':blend(categories)}) as React.CSSProperties;
async function api(path:string,options:RequestInit={}) {
  const response = await fetch(path,{credentials:'same-origin',...options,headers:{...(options.body instanceof FormData ? {} : {'Content-Type':'application/json'}),...options.headers}});
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || 'Something went wrong. Please try again.');
  return body;
}
function CategoryBadge({categories}:{categories:Category[]}) {
  return <span className="category-badge" style={categoryStyle(categories)}><i/>{categories.map(c=>labels[c]).join(' + ')}</span>;
}
function StatusBadge({status,published=false}:{status:Status;published?:boolean}) {
  return <span className={`status status-${status}`}><i/>{published?'Published':statusNames[status]}</span>;
}
function ArtifactImage({url,project,onLoad}:{url:string;project:Project;onLoad?:()=>void}) {
  const [failed,setFailed] = useState(false);
  return !failed ? <div className="artifact-image"><img src={url} alt={`Published artifact for ${project.short}`} onLoad={onLoad} onError={()=>setFailed(true)}/></div> : <div className="artifact-link"><Layers3/><p>Project artifact</p></div>;
}
function ArtifactViewer({ url, project, onClose }: { url: string; project: Project; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    const viewer = dialog.current;
    viewer?.showModal();
    return () => viewer?.close();
  }, []);

  return (
    <dialog className="artifact-viewer" aria-labelledby="artifact-viewer-title" ref={dialog}
      onClose={onClose} onKeyDown={event => event.stopPropagation()}>
      <header className="artifact-viewer-toolbar">
        <h2 id="artifact-viewer-title">{project.short}</h2>
        <div className="artifact-viewer-controls">
          <button className="icon-button" aria-label="Zoom out" disabled={zoom === 1} onClick={() => setZoom(zoom - 0.5)}>
            <Minus size={18} aria-hidden="true"/>
          </button>
          <output aria-label="Chart zoom" aria-live="polite">{zoom}×</output>
          <button className="icon-button" aria-label="Zoom in" disabled={zoom === 4} onClick={() => setZoom(zoom + 0.5)}>
            <Plus size={18} aria-hidden="true"/>
          </button>
          <button className="button secondary" onClick={() => setZoom(1)}>Fit width</button>
          <button className="icon-button" aria-label="Close chart viewer" onClick={() => dialog.current?.close()}>
            <X size={20} aria-hidden="true"/>
          </button>
        </div>
      </header>
      <div className="artifact-viewer-scroll" tabIndex={0} role="region" aria-label="Scrollable chart">
        <img src={url} alt={`Published artifact for ${project.short}`} style={{ width: `${zoom * 100}%` }}/>
      </div>
    </dialog>
  );
}
function PublishedArtifact({ url, project, sourceUrl }: { url: string; project: Project; sourceUrl: string }) {
  const [imageLoaded, setImageLoaded] = useState(false);
  const [viewerOpen, setViewerOpen] = useState(false);

  return <>
    <div className="artifact-actions">
      {imageLoaded && <button className="button primary" onClick={() => setViewerOpen(true)}>
        View chart <Maximize size={16} aria-hidden="true"/>
      </button>}
      <a className={`button ${imageLoaded ? 'secondary' : 'primary'}`} href={url} target="_blank" rel="noreferrer">
        Open original <ArrowUpRight size={17} aria-hidden="true"/>
      </a>
      {sourceUrl && <a className="button secondary" href={sourceUrl} target="_blank" rel="noreferrer">
        View source <ExternalLink size={15} aria-hidden="true"/>
      </a>}
    </div>
    <ArtifactImage url={url} project={project} onLoad={() => setImageLoaded(true)}/>
    {viewerOpen && <ArtifactViewer url={url} project={project} onClose={() => setViewerOpen(false)}/>}
  </>;
}
function PublishedSummary({ summary }: { summary: string }) {
  const content: React.ReactNode[] = [];
  let previousEnd = 0;

  for (const match of summary.matchAll(/\[([^\]\r\n]+)\]\((https?:\/\/[^\s<>()]+)\)/g)) {
    const [citation, label, url] = match;
    content.push(summary.slice(previousEnd, match.index));
    content.push(
      <a key={match.index} href={url} target="_blank" rel="noreferrer">
        {label}
      </a>,
    );
    previousEnd = match.index + citation.length;
  }

  return <p className="published-summary">{content}{summary.slice(previousEnd)}</p>;
}
function PreliminaryProject({project}:{project:typeof preliminaryProjects[number]}) {
  const heading = project.id + '-title';
  return (
    <section className="preliminary-project" id={project.id} aria-labelledby={heading}>
      <div className="preliminary-project-meta">
        <CategoryBadge categories={project.categories} />
      </div>
      <h2 id={heading}>{project.title}</h2>
      <p>{project.summary}</p>
      <div className="preliminary-project-links">
        <a className="button primary" href={project.mapUrl} target="_blank" rel="noreferrer">
          {project.mapLabel} <ArrowUpRight size={16} aria-hidden="true" />
        </a>
        <a className="button secondary" href={project.sourceUrl} target="_blank" rel="noreferrer">
          Source and methods <ExternalLink size={14} aria-hidden="true" />
        </a>
      </div>
    </section>
  );
}
function ProjectPlan({ project, courses, onOpenDay }: {
  project: Project;
  courses: Record<string, Course>;
  onOpenDay: (day: number) => void;
}) {
  return <div className="project-plan">
    <section className="brief-section">
      <h3>What to build</h3>
      <p>{project.deliverable}</p>
      <p className="brief-budget">
        {minutes(project.studyMinutes)} study · {minutes(project.buildMinutes[0])}–{minutes(project.buildMinutes[1])} build
      </p>
    </section>
    {project.study.length > 0 && <section className="brief-section">
      <h3>Study</h3>
      {project.study.map(block => <div className="study-row" key={block.course}>
        <a href={courses[block.course].url} target="_blank" rel="noreferrer">{cleanTitle(courses[block.course].title)}</a>
        <span>{block.review ? 'Reuse prior study' : `${minutes(block.minutes)} · ${block.finish ? 'Finish or review' : 'Continue'}`}</span>
      </div>)}
    </section>}
    <section className="brief-section">
      <h3>Build steps</h3>
      <ol className="action-plan">{project.steps.map(step => <li key={step}>{step}</li>)}</ol>
    </section>
    <details className="brief-disclosure">
      <summary>Methods and sources</summary>
      <div className="brief-disclosure-body">
        <p><strong>Format.</strong> {project.format}</p>
        <p>{project.scope} {project.practice}</p>
        <h3>How the courses apply</h3>
        {project.learn.map(([id, concept]) => <div className="source-row" key={id}>
          <div>
            <a href={courses[id].url} target="_blank" rel="noreferrer">{cleanTitle(courses[id].title)}</a>
            <p>{concept}</p>
          </div>
        </div>)}
        <h3>Evidence</h3>
        <p>{project.check} {project.gate}</p>
        <div className="source-links">{project.data.map(([label, url]) => <a key={url} href={url} target="_blank" rel="noreferrer">
          {label} <ArrowUpRight size={14} aria-hidden="true"/>
        </a>)}</div>
        {project.dependencies.length > 0 && <div className="dependency-links">
          <span>Builds on</span>
          {project.dependencies.map(day => <button key={day} onClick={() => onOpenDay(day)}>Day {day} <ArrowUpRight size={14} aria-hidden="true"/></button>)}
        </div>}
      </div>
    </details>
  </div>;
}

function App() {
  const [portfolio,setPortfolio] = useState<Portfolio|null>(null);
  const [failure,setFailure] = useState('');
  const [session,setSession] = useState({owner:false,local:false});
  const [view,setView] = useState<View>(viewFromUrl());
  const [selected,setSelected] = useState<number|null>(Number(new URLSearchParams(location.search).get('day'))||null);
  const [filter,setFilter] = useState('all');
  const [search,setSearch] = useState('');
  const [phase,setPhase] = useState(-1);
  const [publishedOnly,setPublishedOnly] = useState(false);
  const [mobileMenu,setMobileMenu] = useState(false);
  const [login,setLogin] = useState(requestedPlanner);
  const [loginKey,setLoginKey] = useState('');
  const [message,setMessage] = useState('');
  const [busy,setBusy] = useState(false);
  const [editor,setEditor] = useState(false);
  const [draft,setDraft] = useState<Progress|null>(null);
  const [courseEditor,setCourseEditor] = useState<Course|null>(null);
  const [courseDraft,setCourseDraft] = useState({status:'planned' as Status,credential_url:''});
  const refresh = async () => { const [data,s] = await Promise.all([api('/api/portfolio'),api('/api/session')]);setPortfolio(data);setSession(s); };
  useEffect(()=>{refresh().catch(e=>setFailure(e.message));},[]);
  useEffect(() => {
    if (requestedPlanner && session.owner) location.replace('/events');
  }, [session.owner]);
  const loaded = Boolean(portfolio);
  useEffect(() => {
    if (!loaded) return;
    const url = new URL(location.href);
    if (view === 'about' && isLegacyBioLink(url.searchParams.get('view'), url.hash)) {
      url.searchParams.set('view', 'about');
      url.hash = '';
      history.replaceState(history.state, '', url);
      return;
    }
    const anchor = listedPreliminaryProjects.find(project => location.hash === '#' + project.id);
    if (anchor) document.getElementById(anchor.id)?.scrollIntoView();
  }, [loaded, view]);
  useEffect(()=>{const pop=()=>{const query=new URLSearchParams(location.search);setView(viewFromUrl());setSelected(Number(query.get('day'))||null);setEditor(false);};window.addEventListener('popstate',pop);return()=>window.removeEventListener('popstate',pop);},[]);
  useEffect(()=>{if(!selected&&!login&&!courseEditor)return;const previousFocus=document.activeElement as HTMLElement|null;const elements=()=>Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"] button:not(:disabled),[role="dialog"] a[href],[role="dialog"] input:not(:disabled),[role="dialog"] textarea,[role="dialog"] select,[role="dialog"] summary')).filter(element=>element.getClientRects().length>0);const focus=setTimeout(()=>elements()[0]?.focus(),0);const key=(event:KeyboardEvent)=>{if(event.key==='Escape'){closeProject();setLogin(false);setCourseEditor(null);}if(event.key==='Tab'){const nodes=elements();const first=nodes[0],last=nodes.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}}};window.addEventListener('keydown',key);const prior=document.body.style.overflow;document.body.style.overflow='hidden';return()=>{clearTimeout(focus);window.removeEventListener('keydown',key);document.body.style.overflow=prior;previousFocus?.focus();};},[selected,login,courseEditor]);
  useEffect(()=>{if(message){const timer=setTimeout(()=>setMessage(''),5000);return()=>clearTimeout(timer);}},[message]);
  const route = (next:View,day:number|null=null) => {const query=new URLSearchParams({view:next});if(day)query.set('day',String(day));history.pushState({},'',`/?${query}`);setView(next);setSelected(day);setMobileMenu(false);setEditor(false);if(!day)window.scrollTo({top:0,behavior:'smooth'});};
  const openProject = (project:Project) => {setDraft({...empty(project.day),...portfolio?.progress.find(p=>p.day===project.day)});setMessage('');route(view,project.day);};
  const closeProject = () => {route(view);setDraft(null);};
  const manage = async () => {try {if(session.local){await api('/api/auth/local',{method:'POST'});await refresh();setMessage('Owner mode enabled. Your edits are saved on this server.');}else setLogin(true);}catch(e){setMessage((e as Error).message);}};
  const saveProject = async (event:React.FormEvent) => {event.preventDefault();if(!draft)return;setBusy(true);try{await api(`/api/projects/${draft.day}`,{method:'PUT',body:JSON.stringify({...draft,published:Boolean(draft.published)})});await refresh();setEditor(false);setMessage('Project saved.');}catch(e){setMessage((e as Error).message);}finally{setBusy(false);}};
  const upload = async (file:File) => {setBusy(true);try{const form=new FormData();form.append('file',file);const result=await api('/api/uploads',{method:'POST',body:form});setDraft(d=>d?{...d,artifact_url:result.url}:d);setMessage('File uploaded. Save the project to attach it.');}catch(e){setMessage((e as Error).message);}finally{setBusy(false);}};
  if(failure)return <main className="connection-error"><Compass size={40}/><h1>Fieldnotes couldn’t connect.</h1><p>{failure}</p><button className="button primary" onClick={()=>location.reload()}>Try again</button></main>;
  if(!portfolio)return <main className="connection-error"><Compass size={40}/><p>Opening Fieldnotes…</p></main>;
  const {plan}=portfolio;
  const projects=plan.days;
  const projectForDay = (day: number | null) => day === null ? undefined :
    projects.find(project => project.day <= day && day <= (project.endDay ?? project.day));
  const openDay = (day: number) => {
    const project = projectForDay(day);
    if (project) openProject(project);
  };
  const courseById=Object.fromEntries(plan.courses.map(c=>[c.id,c]));
  const progress=(day:number)=>({...empty(day),...portfolio.progress.find(p=>p.day===day)});
  const complete=projects.filter(p=>progress(p.day).status==='complete').length;
  const published=projects.filter(p=>progress(p.day).published);
  const active=projects.find(p=>progress(p.day).status==='in-progress')||projects.find(p=>progress(p.day).status!=='complete')||projects[projects.length - 1];
  const scheduledCourses=plan.courses.filter(c=>c.plannedFinish).sort((a,b)=>(a.plannedFinish||0)-(b.plannedFinish||0));
  const completedLearning=portfolio.courseProgress.filter(c=>c.status==='complete' && courseById[c.id]?.plannedFinish).length;
  const searchTerm = search.trim().toLowerCase();
  const matchesCategory = (categories:Category[]) => filter === 'all' ||
    (filter === 'mixed' ? categories.length > 1 : categories.includes(filter as Category));
  const visiblePreliminary = listedPreliminaryProjects.filter(project => matchesCategory(project.categories) &&
    `${project.title} ${project.summary} GIS map`.toLowerCase().includes(searchTerm));
  const filtered = projects.filter(project =>
    matchesCategory(project.categories) &&
    (!publishedOnly || progress(project.day).published) &&
    `${project.short} ${project.title} ${project.topic} ${project.format}`.toLowerCase().includes(searchTerm)
  );
  const current=projectForDay(selected);
  const currentProgress=current?progress(current.day):null;
  const navigation = [
    { id: 'overview' as View, label: 'Overview', Icon: Compass },
    { id: 'projects' as View, label: 'Projects', Icon: LayoutGrid },
    { id: 'roadmap' as View, label: 'Roadmap', Icon: Map },
    { id: 'learning' as View, label: 'Learning', Icon: BookOpen },
    { id: 'about' as View, label: 'About the Maker', Icon: UserRound },
  ];
  const card = (project: Project) => {
    const record = progress(project.day);
    return <button key={project.day} className="project-card" onClick={() => openProject(project)} style={categoryStyle(project.categories)}>
      <div className="category-rail"/>
      {Boolean(record.published) && record.artifact_url && <ArtifactImage url={record.artifact_url} project={project}/>}
      <div className="project-card-body">
        <div className="card-eyebrow"><span>{dayLabel(project)}</span><StatusBadge status={record.status} published={Boolean(record.published)}/></div>
        <h3>{project.short}</h3>
        <p>{project.deliverable}</p>
        <div className="card-bottom"><CategoryBadge categories={project.categories}/><ArrowUpRight size={18} aria-hidden="true"/></div>
      </div>
    </button>;
  };
  return <div className="app-shell">
    <aside className={`sidebar ${mobileMenu ? 'is-open' : ''}`} id="main-navigation">
      <a className="brand" href="/" onClick={event => { event.preventDefault(); route('overview'); }}>
        <span className="brand-mark"><Compass size={24} strokeWidth={1.5}/></span>Fieldnotes
      </a>
      <nav aria-label="Main navigation">
        {navigation.map(({id, label, Icon}) => <button key={id} className={`nav-item ${view === id ? 'active' : ''}`}
          onClick={() => route(id)} aria-current={view === id ? 'page' : undefined}><Icon size={19} aria-hidden="true"/><span>{label}</span></button>)}
      </nav>
      <a className="sidebar-bottom" href="/?view=about" aria-label="About Elijah Aikens">
        <span className="avatar" aria-hidden="true">EA</span><strong>Elijah Aikens</strong>
      </a>
    </aside>
    <div className="main-shell">
      <header className="topbar">
        <div className="breadcrumb">
          <button className="mobile-menu" aria-label="Toggle navigation" aria-expanded={mobileMenu}
            aria-controls="main-navigation" onClick={() => setMobileMenu(!mobileMenu)}><Menu size={22}/></button>
          <span className="topbar-title">{navigation.find(item => item.id === view)?.label}</span>
        </div>
        <div className="top-actions">
          {session.owner ? <>
            <a className="text-button" href="/events"><Map size={16} aria-hidden="true"/>Event planner</a>
            <a className="icon-button" href="/api/export" aria-label="Export progress"><Download size={19}/></a>
            <button className="text-button" onClick={async () => { await api('/api/auth/logout',{method:'POST'}); await refresh(); }}>Exit owner mode</button>
          </> : <button className="text-button" onClick={manage}><LockKeyhole size={16} aria-hidden="true"/>Manage</button>}
        </div>
      </header>
      <main>
        {view === 'overview' && <>
          <section className="hero overview-hero">
            <div className="hero-copy">
              <h1>30-day operational challenge</h1>
              <p>A portfolio on how disasters and conflict strain essential resources.</p>
              <div className="overview-next">
                <button className="button light" onClick={() => openProject(active)}>
                  {complete === projects.length ? `Review ${dayLabel(active)}` : `${dayLabel(active)} · ${active.short}`} <ArrowUpRight size={17} aria-hidden="true"/>
                </button>
                <span>{complete} of {projects.length} complete</span>
              </div>
            </div>
            <svg className="hero-contours" viewBox="0 0 440 300" aria-hidden="true">
              <g fill="none" stroke="currentColor" strokeWidth=".9">
                {Array.from({length:15}, (_,i) => <path key={i} d={`M${-70+i*2} ${85+i*15}C70 ${-60+i*11} 120 ${210+i*12} 235 ${70+i*10}S390 ${20+i*7} 500 ${130+i*9}`}/>)}
              </g>
            </svg>
          </section>
          {published.length > 0 && <section className="work-section">
            <div className="section-heading"><h2>Published projects</h2><button className="text-button" onClick={() => route('projects')}>All projects <ArrowRight size={16} aria-hidden="true"/></button></div>
            <div className="projects-grid">{published.slice(0, 3).map(card)}</div>
          </section>}
          <section className="preliminary-section">
            <h2>Preliminary projects</h2>
            {listedPreliminaryProjects.map(project => <PreliminaryProject key={project.id} project={project}/>)}
          </section>
        </>}
        {view === 'about' && <section className="author-bio" aria-labelledby="author-name">
          <header className="page-heading author-bio-heading">
            <h1 id="author-name">Elijah Aikens</h1>
          </header>
          <div className="author-portraits">
            <figure className="author-portrait">
              <img src={ruralPortrait} width={1024} height={1536} alt="Black-and-white portrait of Elijah Aikens with his camera on a hillside in rural Ukraine."/>
              <figcaption>Elijah Aikens, Rural Ukraine 2023</figcaption>
            </figure>
            <figure className="author-portrait">
              <img src={seatedPortrait} width={1025} height={1536} alt="Black-and-white portrait of Elijah Aikens seated beside his camera, looking down at an open book."/>
            </figure>
          </div>
          <div className="author-bio-copy">
            <p>I’m a Human Data Manager at micro1, where I manage reviewer operations supporting hundreds of experts. My work includes onboarding, reviewer guidance, quality systems, performance reporting, and workflow automation.</p>
            <p>From 2022 to 2025, I worked as a photojournalist in wartime Ukraine. Living with air raid alerts and daily uncertainty gave me a sharper understanding of resilience and the human side of policy. That experience still shapes how I approach leadership, data, and communication.</p>
            <p>My background is in political science, and I work with GIS, SQL, and spreadsheets. I’ve built tools to track travel, map personal history, and analyze environmental and economic patterns. On Fieldnotes, I use those same tools to study how disasters and conflict affect the resources people depend on.</p>
            <a className="text-button" href="https://www.linkedin.com/in/elijahaikens/" target="_blank" rel="noreferrer">
              LinkedIn <ExternalLink size={15} aria-hidden="true"/>
            </a>
          </div>
        </section>}
        {view === 'projects' && <>
          <div className="page-heading"><h1>Projects</h1></div>
          <div className="collection-controls">
            <div className="filter-group" role="group" aria-label="Filter projects by domain">
              {[['all','All'],['fire','Fire'],['logistics','Logistics'],['war','Conflict'],['mixed','Cross-domain'],['other','Conservation']].map(([id,label]) =>
                <button key={id} aria-pressed={filter === id} className={`filter ${filter === id ? 'chosen' : ''}`} onClick={() => setFilter(id)}>{label}</button>)}
            </div>
            <label className="search-box"><Search size={18} aria-hidden="true"/>
              <input placeholder="Find a project…" value={search} onChange={event => setSearch(event.target.value)} aria-label="Search projects"/>
            </label>
          </div>
          <div className="collection-subline">
            <label><input type="checkbox" checked={publishedOnly} onChange={event => setPublishedOnly(event.target.checked)}/>Published only</label>
          </div>
          {visiblePreliminary.length > 0 && <section className="preliminary-section">
            <h2>Preliminary projects</h2>
            {visiblePreliminary.map(project => <PreliminaryProject key={project.id} project={project}/>)}
          </section>}
          {filtered.length > 0 && <div className="projects-grid">{filtered.map(card)}</div>}
          {visiblePreliminary.length === 0 && filtered.length === 0 && <div className="empty-state">
            <h2>No matching projects</h2>
            <button className="button secondary" onClick={() => { setFilter('all'); setSearch(''); setPublishedOnly(false); }}>Clear filters</button>
          </div>}
        </>}
        {view === 'roadmap' && <>
          <div className="page-heading"><h1>30-day roadmap</h1></div>
          <div className="roadmap-progress">
            <div><strong>{complete} of {projects.length} complete</strong></div>
            <div className="progress-track" aria-hidden="true"><i style={{width:`${complete/projects.length*100}%`}}/></div>
          </div>
          <label className="phase-select">Phase
            <select value={phase} onChange={event => setPhase(Number(event.target.value))}>
              <option value={-1}>All phases</option>
              {plan.phases.map((item,index) => <option value={index} key={item.title}>{item.title}</option>)}
            </select>
          </label>
          {plan.phases.map((item,index) => (phase === -1 || phase === index) && <section className="phase-section" key={item.title}>
            <div className="phase-heading"><div><h2>{item.title}</h2><p>{item.range} · {item.skill}</p></div></div>
            <div className="roadmap-rows">{projects.filter(project => Math.floor((project.day - 1) / 5) === index).map(project => {
              const record = progress(project.day);
              return <button className="roadmap-row" key={project.day} style={categoryStyle(project.categories)} onClick={() => openProject(project)}>
                <span className="roadmap-day">{dayRange(project)}</span>
                <span className="roadmap-title">{project.short}</span>
                <StatusBadge status={record.status} published={Boolean(record.published)}/>
                <ArrowUpRight size={18} aria-hidden="true"/>
              </button>;
            })}</div>
          </section>)}
        </>}
        {view === 'learning' && <>
          <div className="page-heading"><h1>Learning & credentials</h1>
            <p>{completedLearning} of {scheduledCourses.length} sources completed · {Math.round(plan.studyTotalMinutes/60)} planned study hours</p>
          </div>
          <div className="learning-list">{scheduledCourses.map(course => {
            const record = portfolio.courseProgress.find(item => item.id === course.id);
            const applied = projects.filter(project => project.learn.some(([id]) => id === course.id));
            const plannedProject = projectForDay(course.plannedFinish);
            return <article className="learning-row" key={course.id}>
              <div>
                <h3><a href={course.url} target="_blank" rel="noreferrer">{cleanTitle(course.title)} <ArrowUpRight size={16} aria-hidden="true"/></a></h3>
                <p>{plannedProject?.endDay ? `Planned finish during ${dayLabel(plannedProject)}` : `Planned finish on Day ${course.plannedFinish}`}</p>
                {record?.status === 'complete' && record.credential_url && <a className="credential-link" href={record.credential_url} target="_blank" rel="noreferrer">
                  View credential <ExternalLink size={14} aria-hidden="true"/>
                </a>}
                <details className="course-details">
                  <summary>Course details</summary>
                  <p>{course.kind} · {course.duration}</p>
                  <p>{course.focus}</p>
                  {applied.length > 0 && <p>Applied on {applied.map(dayLabel).join(', ')}.</p>}
                </details>
              </div>
              <div className="learning-actions">
                <StatusBadge status={record?.status || 'planned'}/>
                {session.owner && <button className="text-button" onClick={() => {
                  setCourseEditor(course);
                  setCourseDraft({ status: record?.status || 'planned', credential_url: record?.credential_url || '' });
                }}>Update <Plus size={15} aria-hidden="true"/></button>}
              </div>
            </article>;
          })}</div>
        </>}
        <footer>Fieldnotes · Elijah Aikens</footer>
      </main>
    </div>
    {current&&currentProgress&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)closeProject();}}><section key={current.day} className="project-dialog" role="dialog" aria-modal="true" aria-labelledby="project-title"><div className="dialog-top"><span className="dialog-day">{dayLabel(current)}</span>
    <div className="dialog-controls">
      {session.owner && !editor && <button className="text-button" onClick={() => { setDraft(currentProgress); setEditor(true); }}>Edit project</button>}
      <button className="icon-button" aria-label="Close project" onClick={closeProject}><X size={22}/></button>
    </div></div><div className="dialog-title"><h2 id="project-title">{current.title}</h2><div className="dialog-meta"><CategoryBadge categories={current.categories}/><StatusBadge status={currentProgress.status} published={Boolean(currentProgress.published)}/></div></div>
      {editor&&draft?<form className="editor-form" onSubmit={saveProject}><div className="form-pair"><label>Project status<select value={draft.status} onChange={e=>setDraft({...draft,status:e.target.value as Status,published:e.target.value==='complete'?draft.published:0})}>{(['planned','in-progress','complete'] as Status[]).map(s=><option key={s} value={s}>{statusNames[s]}</option>)}</select></label><label>Artifact / demo URL<input type="text" value={draft.artifact_url} onChange={e=>setDraft({...draft,artifact_url:e.target.value})} placeholder="https://… or upload below"/></label></div><label className="upload-area"><Upload size={19}/><span>{busy?'Working…':'Upload a project file'}<small>PNG, JPEG, WebP, PDF · up to 8 MB</small></span><input type="file" accept="image/png,image/jpeg,image/webp,application/pdf" disabled={busy} onChange={e=>{if(e.target.files?.[0])upload(e.target.files[0]);}}/></label><label>Public project write-up<textarea rows={5} value={draft.summary} onChange={e=>setDraft({...draft,summary:e.target.value})} placeholder="Explain the finding and how you reached it. Cite sources with [name](https://…)." maxLength={5000}/></label><details className="brief-disclosure editor-options"><summary>Optional links and private notes</summary>
    <div className="editor-options-body"><div className="form-pair"><label>GitHub source URL<input value={draft.repo_url} onChange={e=>setDraft({...draft,repo_url:e.target.value})} placeholder="https://github.com/…"/></label><label>Evidence / data source URL<input value={draft.evidence_url} onChange={e=>setDraft({...draft,evidence_url:e.target.value})} placeholder="https://…"/></label></div><label>Private progress notes<textarea rows={3} value={draft.notes||''} onChange={e=>setDraft({...draft,notes:e.target.value})} placeholder="Keep working notes here. Only visible in owner mode." maxLength={15000}/></label></div></details><label className="publish-check"><input type="checkbox" checked={Boolean(draft.published)} onChange={e=>setDraft({...draft,published:e.target.checked?1:0})}/><span>Publish this completed project<small>Requires a completed status and an artifact. Draft notes remain private.</small></span></label><div className="form-actions"><button className="button secondary" type="button" onClick={()=>setEditor(false)}>Cancel</button><button className="button primary" disabled={busy} type="submit">{busy?'Saving…':'Save project'}<Check size={16}/></button></div></form>:<>
        {currentProgress.published && currentProgress.artifact_url ? <>
          <PublishedArtifact key={currentProgress.artifact_url} project={current} url={currentProgress.artifact_url} sourceUrl={currentProgress.repo_url}/>
          <PublishedSummary summary={currentProgress.summary}/>
          <details className="brief-disclosure">
            <summary>Project plan</summary>
            <ProjectPlan project={current} courses={courseById} onOpenDay={openDay}/>
          </details>
        </> : <ProjectPlan project={current} courses={courseById} onOpenDay={openDay}/>}

        {session.owner && currentProgress.notes && <details className="brief-disclosure owner-notes">
          <summary>Private notes</summary>
          <p>{currentProgress.notes}</p>
        </details>}
      </>}
    </section></div>}
    {login&&<div className="modal-backdrop"><form className="small-dialog" role="dialog" aria-modal="true" aria-labelledby="login-title" onSubmit={async e=>{e.preventDefault();setBusy(true);try{await api('/api/auth/login',{method:'POST',body:JSON.stringify({key:loginKey})});setLogin(false);setLoginKey('');await refresh();setMessage('Owner mode enabled.');}catch(err){setMessage((err as Error).message);}finally{setBusy(false);}}}><button type="button" className="icon-button close-small" onClick={()=>setLogin(false)} aria-label="Close sign in"><X size={20}/></button><LockKeyhole size={28}/><h2 id="login-title">Owner workspace</h2><p>Enter your private owner access key to manage progress and publish work.</p><label>Owner access key<input autoFocus type="password" value={loginKey} onChange={e=>setLoginKey(e.target.value)} required autoComplete="current-password"/></label><button type="submit" className="button primary" disabled={busy}>{busy?'Signing in…':'Sign in'}<ArrowRight size={16}/></button></form></div>}
    {courseEditor&&<div className="modal-backdrop"><form className="small-dialog" role="dialog" aria-modal="true" aria-labelledby="course-edit-title" onSubmit={async e=>{e.preventDefault();setBusy(true);try{await api(`/api/courses/${courseEditor.id}`,{method:'PUT',body:JSON.stringify(courseDraft)});await refresh();setCourseEditor(null);setMessage('Learning progress saved.');}catch(err){setMessage((err as Error).message);}finally{setBusy(false);}}}><button type="button" className="icon-button close-small" aria-label="Close learning editor" onClick={()=>setCourseEditor(null)}><X size={20}/></button><BookOpen size={27}/><h2 id="course-edit-title">{cleanTitle(courseEditor.title)}</h2><label>Learning status<select value={courseDraft.status} onChange={e=>setCourseDraft({...courseDraft,status:e.target.value as Status})}>{(['planned','in-progress','complete'] as Status[]).map(s=><option key={s} value={s}>{statusNames[s]}</option>)}</select></label>{courseEditor.kind!=='Prerequisite reading'&&<label>Earned credential URL (optional)<input value={courseDraft.credential_url} onChange={e=>setCourseDraft({...courseDraft,credential_url:e.target.value})} placeholder="https://…"/></label>}<p>{courseEditor.credential}</p><button className="button primary" type="submit" disabled={busy}>Save learning progress<Check size={16}/></button></form></div>}
    {message&&<div className="toast" role="status">{message}<button aria-label="Dismiss message" onClick={()=>setMessage('')}><X size={15}/></button></div>}
  </div>;
}

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {/^\/events\/?$/.test(location.pathname)
      ? <React.Suspense fallback={<main className="connection-error">Opening the planner…</main>}><EventPlanner/></React.Suspense>
      : <App/>}
  </React.StrictMode>
);
