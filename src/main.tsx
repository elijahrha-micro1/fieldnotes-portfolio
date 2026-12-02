import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowUpRight, ArrowRight, BookOpen, Check, ChevronRight, Compass, Download, ExternalLink, Flame, Layers3, LayoutGrid, LockKeyhole, Map, Maximize, Menu, Minus, Plus, Search, Shield, Sprout, Truck, Upload, X } from 'lucide-react';
import './styles.css';

type Category = 'fire' | 'logistics' | 'war' | 'other';
type Status = 'planned' | 'in-progress' | 'complete';
type Course = { id: string; title: string; url: string; kind: string; duration: string; focus: string; plannedFinish: number | null; credential: string; prerequisiteStatus: string };
type StudyBlock = { course: string; minutes: number; finish: boolean; focus?: string };
type Project = { day: number; short: string; title: string; format: string; categories: Category[]; topic: string; deliverable: string; scope: string; metric: string; practice: string; steps: string[]; dependencies: number[]; learn: [string,string][]; study: StudyBlock[]; studyMinutes: number; buildMinutes: number[]; data: [string,string][]; check: string; gate: string; mode: string };
type Progress = { day: number; status: Status; published: number; summary: string; notes?: string; artifact_url: string; repo_url: string; evidence_url: string; updated_at?: string };
type CourseProgress = { id: string; status: Status; credential_url: string; completed_at: string };
type Portfolio = { plan: { days: Project[]; courses: Course[]; phases: {title:string;range:string;skill:string}[]; studyTotalMinutes:number }; progress:Progress[]; courseProgress:CourseProgress[]; owner:boolean };
type View = 'overview' | 'projects' | 'roadmap' | 'learning';
const labels: Record<Category,string> = {fire:'Fire',logistics:'Logistics',war:'Conflict',other:'Conservation'};
const colors: Record<Category,string> = {fire:'#dd672f',logistics:'#ca9e39',war:'#3c6a50',other:'#a18c6b'};
const icons = {fire:Flame,logistics:Truck,war:Shield,other:Sprout};
const statusNames = {planned:'Planned','in-progress':'In progress',complete:'Complete'};
const preliminaryProjects: {id:string; title:string; summary:string; categories:Category[]; mapLabel:string; mapUrl:string; sourceUrl:string}[] = [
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
    title: 'Hormuz Maritime Replay',
    summary: 'Replay the 2026 disruption to commercial shipping through the Strait of Hormuz. Compare port traffic against pre-conflict averages and explore archived incident reports and seafarer evacuations.',
    categories: ['logistics', 'war'],
    mapLabel: 'Open Hormuz replay',
    mapUrl: 'https://hormuz-maritime-pilot.onrender.com/',
    sourceUrl: 'https://github.com/elijahrha-micro1/hormuz-maritime-pilot',
  },
];
const empty = (day:number):Progress => ({day,status:'planned',published:0,summary:'',notes:'',artifact_url:'',repo_url:'',evidence_url:''});
const cleanTitle = (title:string) => title.replace(/^(FEMA|NWCG)\s+[A-Z]+-[\d.A-Z]+:\s*/, '').replace(/ \(Online\).*$/, '');
const minutes = (value:number) => value >= 60 ? `${Math.floor(value/60)}h${value%60 ? ` ${value%60}m` : ''}` : `${value}m`;
const viewFromUrl = ():View => {const value=new URLSearchParams(location.search).get('view');return ['overview','projects','roadmap','learning'].includes(value||'')?value as View:'overview';};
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
function Preview({project,large=false}:{project:Project;large?:boolean}) {
  const kind = project.format.toLowerCase();
  const map = /map|atlas/.test(kind);
  return <div className={`project-preview ${large?'preview-large':''}`} style={categoryStyle(project.categories)}>
    <div className="preview-grid"/>
    <svg viewBox="0 0 400 170" role="img" aria-label={`Illustrative ${map?'map':'chart'} motif for planned project; no measured data`}>
      {map ? <>
        <g className="contours" fill="none" stroke="currentColor" strokeWidth="1.1"><path d="M-30 115C40 38 91 141 163 77S270 11 320 57 422 35 442 0"/><path d="M-30 132C47 50 94 154 170 91S268 25 319 72 430 47 450 17"/><path d="M-30 149C46 66 100 169 180 106S278 46 325 89 429 60 452 32"/><path d="M-30 164C50 83 108 184 190 123S282 65 331 106 432 78 453 49"/><path d="M-30 98C31 21 84 123 150 59S267 -4 318 41 418 17 441 -18"/></g>
        {[ [86,89],[175,100],[251,57],[316,100] ].map(([x,y],i)=><g key={i}><circle cx={x} cy={y} r={i===1?11:6} fill="var(--category)" opacity=".18"/><circle cx={x} cy={y} r="3" fill="var(--category)"/></g>)}
        <path d="M86 89L175 100 251 57 316 100" fill="none" stroke="var(--category)" strokeDasharray="3 5" opacity=".45"/>
      </> : <>
        <path d="M55 30V137H350" fill="none" stroke="currentColor" opacity=".18"/>
        {[50,80,110].map(y=><path key={y} d={`M55 ${y}H350`} stroke="currentColor" opacity=".06"/>)}
        {[47,75,58,102,81,57,93].map((h,i)=><rect key={i} x={77+i*36} y={137-h} width="16" height={h} rx="1" fill="var(--category)" opacity={i===3?'.75':'.24'}/>)}
        <path d="M85 102L121 87 157 94 193 58 229 68 265 91 301 63" fill="none" stroke="var(--category)" strokeWidth="2"/>
      </>}
    </svg>
    <span className="preview-label">ILLUSTRATIVE {map?'MAP':'CHART'} · PLANNED</span>
    <span className="preview-day">{String(project.day).padStart(2,'0')}</span>
  </div>;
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
        <span className="section-kicker">PRELIMINARY PROJECT</span>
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
  const [login,setLogin] = useState(false);
  const [loginKey,setLoginKey] = useState('');
  const [message,setMessage] = useState('');
  const [busy,setBusy] = useState(false);
  const [editor,setEditor] = useState(false);
  const [draft,setDraft] = useState<Progress|null>(null);
  const [courseEditor,setCourseEditor] = useState<Course|null>(null);
  const [courseDraft,setCourseDraft] = useState({status:'planned' as Status,credential_url:''});
  const refresh = async () => { const [data,s] = await Promise.all([api('/api/portfolio'),api('/api/session')]);setPortfolio(data);setSession(s); };
  useEffect(()=>{refresh().catch(e=>setFailure(e.message));},[]);
  const loaded = Boolean(portfolio);
  useEffect(() => {
    const anchor = preliminaryProjects.find(project => location.hash === '#' + project.id);
    if (loaded && anchor) document.getElementById(anchor.id)?.scrollIntoView();
  }, [loaded, view]);
  useEffect(()=>{const pop=()=>{const query=new URLSearchParams(location.search);setView(viewFromUrl());setSelected(Number(query.get('day'))||null);setEditor(false);};window.addEventListener('popstate',pop);return()=>window.removeEventListener('popstate',pop);},[]);
  useEffect(()=>{if(!selected&&!login&&!courseEditor)return;const previousFocus=document.activeElement as HTMLElement|null;const elements=()=>Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"] button:not(:disabled),[role="dialog"] a[href],[role="dialog"] input:not(:disabled),[role="dialog"] textarea,[role="dialog"] select'));const focus=setTimeout(()=>elements()[0]?.focus(),0);const key=(event:KeyboardEvent)=>{if(event.key==='Escape'){closeProject();setLogin(false);setCourseEditor(null);}if(event.key==='Tab'){const nodes=elements();const first=nodes[0],last=nodes.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}}};window.addEventListener('keydown',key);const prior=document.body.style.overflow;document.body.style.overflow='hidden';return()=>{clearTimeout(focus);window.removeEventListener('keydown',key);document.body.style.overflow=prior;previousFocus?.focus();};},[selected,login,courseEditor]);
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
  const courseById=Object.fromEntries(plan.courses.map(c=>[c.id,c]));
  const progress=(day:number)=>({...empty(day),...portfolio.progress.find(p=>p.day===day)});
  const complete=projects.filter(p=>progress(p.day).status==='complete').length;
  const published=projects.filter(p=>progress(p.day).published);
  const active=projects.find(p=>progress(p.day).status==='in-progress')||projects.find(p=>progress(p.day).status!=='complete')||projects[29];
  const scheduledCourses=plan.courses.filter(c=>c.plannedFinish).sort((a,b)=>(a.plannedFinish||0)-(b.plannedFinish||0));
  const completedLearning=portfolio.courseProgress.filter(c=>c.status==='complete').length;
  const searchTerm = search.trim().toLowerCase();
  const matchesCategory = (categories:Category[]) => filter === 'all' ||
    (filter === 'mixed' ? categories.length > 1 : categories.includes(filter as Category));
  const visiblePreliminary = preliminaryProjects.filter(project => matchesCategory(project.categories) &&
    `${project.title} ${project.summary} GIS map`.toLowerCase().includes(searchTerm));
  const filtered=projects.filter(p=>matchesCategory(p.categories)&&(!publishedOnly||progress(p.day).published)&&`${p.title} ${p.topic} ${p.format}`.toLowerCase().includes(searchTerm));
  const current=projects.find(p=>p.day===selected);
  const currentProgress=current?progress(current.day):null;
  const navigation = [{id:'overview' as View,label:'Overview',Icon:Compass},{id:'projects' as View,label:'Projects',Icon:LayoutGrid},{id:'roadmap' as View,label:'30-day roadmap',Icon:Map},{id:'learning' as View,label:'Learning & credentials',Icon:BookOpen}];
  const card=(project:Project)=><button key={project.day} className="project-card" onClick={()=>openProject(project)} style={categoryStyle(project.categories)}>
    <div className="category-rail"/>
    {progress(project.day).published&&progress(project.day).artifact_url?<ArtifactImage url={progress(project.day).artifact_url} project={project}/>:<Preview project={project}/>}
    <div className="project-card-body"><div className="card-eyebrow"><span>DAY {String(project.day).padStart(2,'0')}</span><StatusBadge status={progress(project.day).status} published={Boolean(progress(project.day).published)}/></div><h3>{project.short}</h3><p>{progress(project.day).published&&progress(project.day).summary?progress(project.day).summary:project.deliverable}</p><div className="card-bottom"><CategoryBadge categories={project.categories}/><ArrowUpRight size={19}/></div></div>
  </button>;
  return <div className="app-shell">
    <aside className={`sidebar ${mobileMenu?'is-open':''}`}>
      <a className="brand" href="/" onClick={e=>{e.preventDefault();route('overview');}}><span className="brand-mark"><Compass size={24} strokeWidth={1.5}/></span><span>FIELDNOTES<span className="brand-sub">AN OPERATIONAL PORTFOLIO</span></span></a>
      <div className="sidebar-label">EXPLORE THE WORK</div>
      <nav aria-label="Main navigation">{navigation.map(({id,label,Icon})=><button key={id} className={`nav-item ${view===id?'active':''}`} onClick={()=>route(id)} aria-current={view===id?'page':undefined}><Icon size={18}/><span>{label}</span>{view===id&&<ChevronRight size={15}/>}</button>)}</nav>
      <div className="sidebar-challenge"><span className="sidebar-label">THE BUILD IN PUBLIC</span><div><strong>{String(complete).padStart(2,'0')}</strong><span>/ 30 projects</span></div><div className="sidebar-progress"><span style={{width:`${complete/30*100}%`}}/></div><p>Progress through the 30-day challenge.</p></div>
      <div className="sidebar-bottom"><span className="avatar">EA</span><div><strong>Elijah Aikens</strong><span>Operational analytics</span></div><ArrowUpRight size={16}/></div>
    </aside>
    <div className="main-shell">
      <header className="topbar"><div className="breadcrumb"><button className="mobile-menu" aria-label="Toggle navigation" onClick={()=>setMobileMenu(!mobileMenu)}><Menu size={20}/></button><span>ELIJAH AIKENS</span><i/><span>{navigation.find(n=>n.id===view)?.label||'Overview'}</span></div><div className="top-actions"><span className="public-label"><span/> {session.owner?'Owner workspace':'Public field journal'}</span>{session.owner?<><a className="icon-button" href="/api/export" aria-label="Export progress"><Download size={17}/></a><button className="text-button" onClick={async()=>{await api('/api/auth/logout',{method:'POST'});await refresh();}}>Exit owner mode</button></>:<button className="text-button" onClick={manage}><LockKeyhole size={14}/>Manage</button>}</div></header>
      <main>
        {view==='overview'&&<>
          <section className="hero">
            <div className="hero-topline"><span className="overline"><i/> THE 30-DAY OPERATIONAL CHALLENGE</span><span className="hero-index">FIELD JOURNAL / 001</span></div>
            <div className="hero-layout"><div className="hero-copy"><h1>The operational<br/>picture.<span>Built in public.</span></h1><p>A portfolio examining how disasters and conflict strain essential resources.</p><button className="button light" onClick={()=>openProject(active)}>{complete?'Continue the challenge':'Start with Day 01'}<ArrowUpRight size={17}/></button></div>
              <div className="hero-art" aria-hidden="true"><svg viewBox="0 0 440 300"><g fill="none" stroke="currentColor" strokeWidth=".9">{Array.from({length:15},(_,i)=><path key={i} d={`M${-70+i*2} ${85+i*15}C70 ${-60+i*11} 120 ${210+i*12} 235 ${70+i*10}S390 ${20+i*7} 500 ${130+i*9}`}/>)}</g><g className="hero-cross"><path d="M267 85v36M249 103h36" stroke="currentColor"/><circle cx="267" cy="103" r="40" fill="none" stroke="currentColor" strokeDasharray="2 5"/><circle cx="267" cy="103" r="5" fill="currentColor"/></g></svg><div className="field-stamp"><span>THE FOCUS</span><strong>Resource gaps</strong><div className="stamp-colors"><i/><i/><i/></div></div><span className="art-caption">FIELDNOTES / OPERATIONAL RESEARCH</span></div>
            </div>
            <div className="hero-footer"><span>WILDFIRE</span><span>CONFLICT</span><span>LOGISTICS</span><span>CONSERVATION & RECOVERY</span><ArrowUpRight size={17}/></div>
          </section>
          <div className="metrics-strip"><div><span className="metric-label">PROJECTS COMPLETED</span><strong>{String(complete).padStart(2,'0')}<small>/ 30</small></strong></div><div><span className="metric-label">CHALLENGE WORK PUBLISHED</span><strong>{String(published.length).padStart(2,'0')}<small>artifacts</small></strong></div><div><span className="metric-label">LEARNING COMPLETED</span><strong>{String(completedLearning).padStart(2,'0')}<small>sources</small></strong></div><div className="metric-note"><Layers3 size={20}/><p>A practical portfolio.<br/><strong>Evidence over assumptions.</strong></p></div></div>
          {preliminaryProjects.map(project => <PreliminaryProject key={project.id} project={project} />)}
          <section className="current-focus"><div><div className="section-kicker">NEXT ON THE BOARD</div><h2>Day {String(active.day).padStart(2,'0')}<span>{active.short}</span></h2><p>{active.deliverable}</p><div className="focus-bottom"><CategoryBadge categories={active.categories}/><span>{minutes(active.studyMinutes)} study · {minutes(active.buildMinutes[0])}–{minutes(active.buildMinutes[1])} build</span></div></div><button className="round-arrow" aria-label={`Open Day ${active.day} brief`} onClick={()=>openProject(active)}><ArrowUpRight size={25}/></button></section>
          <section className="work-section"><div className="section-heading"><div><div className="section-kicker">THE PROJECT COLLECTION</div><h2>From questions to evidence.</h2></div><button className="text-button" onClick={()=>route('projects')}>All 30 projects <ArrowRight size={16}/></button></div><p className="section-intro">Planned projects appear here until finished work is ready to publish.</p><div className="legend"><span><i style={{background:colors.fire}}/>Fire</span><span><i style={{background:colors.logistics}}/>Logistics</span><span><i style={{background:colors.war}}/>Conflict</span><span><i className="mixed-swatch"/>Cross-domain blends</span></div><div className="projects-grid">{projects.slice(0,6).map(card)}</div></section>
          <section className="method-band"><div className="method-mark"><Layers3 size={30}/></div><div><div className="section-kicker">THE METHOD</div><h2>Coursework applied to real problems.</h2><p>Each project applies two learning sources to a specific operational question, with links to the supporting evidence.</p></div><button className="text-button" onClick={()=>route('learning')}>Explore the learning <ArrowUpRight size={17}/></button></section>
        </>}
        {view==='projects'&&<>
          <div className="page-heading"><span className="section-kicker">THE PROJECT COLLECTION</span><h1>Operational work,<br/><em>one question at a time.</em></h1><p>Explore the full plan and published work. A blended color marks a project that crosses domains.</p></div>
          <div className="collection-controls"><div className="filter-group" role="group" aria-label="Filter projects by domain">{[['all','All projects'],['fire','Fire'],['logistics','Logistics'],['war','Conflict'],['mixed','Cross-domain'],['other','Other']].map(([id,label])=><button key={id} aria-pressed={filter===id} className={`filter ${filter===id?'chosen':''}`} onClick={()=>setFilter(id)}>{label}</button>)}</div><label className="search-box"><Search size={17}/><input placeholder="Find a project…" value={search} onChange={e=>setSearch(e.target.value)} aria-label="Search projects"/></label></div>
          <div className="collection-subline"><span>{filtered.length} challenge {filtered.length===1?'project':'projects'}{visiblePreliminary.length > 0 && ` · ${visiblePreliminary.length} preliminary ${visiblePreliminary.length === 1 ? 'project' : 'projects'}`}</span><label><input type="checkbox" checked={publishedOnly} onChange={e=>setPublishedOnly(e.target.checked)}/>Published work only</label></div>
          {visiblePreliminary.map(project => <PreliminaryProject key={project.id} project={project} />)}
          {filtered.length>0 && <div className="projects-grid">{filtered.map(card)}</div>}
          {visiblePreliminary.length===0 && filtered.length===0 && <div className="empty-state"><Layers3 size={28}/><h2>{publishedOnly?'No matching published projects.':'No matching projects.'}</h2><p>{publishedOnly?'Adjust the filters or view the full project plan.':'Try another domain or search term.'}</p><button className="button secondary" onClick={()=>{setFilter('all');setSearch('');setPublishedOnly(false);}}>View the project plan</button></div>}
        </>}
        {view==='roadmap'&&<>
          <div className="page-heading"><span className="section-kicker">THE BUILD SEQUENCE</span><h1>Thirty days.<br/><em>A deliberate progression.</em></h1><p>The sequence starts with short courses and builds toward more demanding projects.</p></div>
          <div className="roadmap-progress"><div><strong>{complete} of 30 complete</strong><span>{Math.round(complete/30*100)}%</span></div><div className="progress-track"><i style={{width:`${complete/30*100}%`}}/></div></div>
          <div className="phase-filters"><button className={phase===-1?'chosen':''} onClick={()=>setPhase(-1)}>All phases</button>{plan.phases.map((p,i)=><button key={p.title} className={phase===i?'chosen':''} onClick={()=>setPhase(i)}>{String(i+1).padStart(2,'0')} · {p.title}</button>)}</div>
          {plan.phases.map((p,i)=>(phase===-1||phase===i)&&<section className="phase-section" key={p.title}><div className="phase-heading"><span className="phase-number">0{i+1}</span><div><span className="section-kicker">{p.range}</span><h2>{p.title}</h2><p>{p.skill}</p></div></div><div className="roadmap-rows">{projects.slice(i*5,i*5+5).map(project=><button className="roadmap-row" key={project.day} style={categoryStyle(project.categories)} onClick={()=>openProject(project)}><span className="roadmap-day">{String(project.day).padStart(2,'0')}</span><div className="roadmap-title"><h3>{project.short}</h3><span>{project.learn.map(([id])=>cleanTitle(courseById[id].title)).join(' + ')}</span></div><CategoryBadge categories={project.categories}/><StatusBadge status={progress(project.day).status}/><ArrowUpRight size={18}/></button>)}</div></section>)}
        </>}
        {view==='learning'&&<>
          <div className="page-heading"><span className="section-kicker">THE LEARNING FOUNDATION</span><h1>Knowledge,<br/><em>put to work.</em></h1><p>Study linked directly to project work. Completed learning and earned credentials are recorded separately.</p></div>
          <div className="learning-callout"><BookOpen size={23}/><div><strong>Study once. Apply repeatedly.</strong><p>About {Math.round(plan.studyTotalMinutes/60)} planned study hours across the challenge, plus project work. Directive reviews are reading, not certifications.</p></div><span>{completedLearning} / {scheduledCourses.length}<small>sources completed</small></span></div>
          <div className="learning-list">{scheduledCourses.map(course=>{const cp=portfolio.courseProgress.find(c=>c.id===course.id);const applied=projects.filter(p=>p.learn.some(([id])=>id===course.id));return <article className="learning-row" key={course.id}><span className="learning-icon">{cp?.status==='complete'?<Check size={20}/>:<BookOpen size={20}/>}</span><div><div className="learning-meta">{course.kind}<span>Planned finish · Day {course.plannedFinish}</span></div><h3><a href={course.url} target="_blank" rel="noreferrer">{cleanTitle(course.title)}<ArrowUpRight size={14}/></a></h3><p>{course.focus}</p><div className="learning-uses">{applied.length?`Applied on Days ${applied.map(p=>p.day).join(', ')}`:'Preparation for later project work'}{cp?.status==='complete'&&cp.credential_url&&<a href={cp.credential_url} target="_blank" rel="noreferrer">View credential <ExternalLink size={12}/></a>}</div></div><div className="learning-actions"><StatusBadge status={cp?.status||'planned'}/>{session.owner&&<button className="text-button" onClick={()=>{setCourseEditor(course);setCourseDraft({status:cp?.status||'planned',credential_url:cp?.credential_url||''});}}>Update <Plus size={14}/></button>}</div></article>;})}</div>
        </>}
        <footer><span><Compass size={17}/>FIELDNOTES <i/> ELIJAH AIKENS</span><p>An independent portfolio in progress.</p><span>BUILT WITH GITHUB + RENDER</span></footer>
      </main>
    </div>
    {current&&currentProgress&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)closeProject();}}><section className="project-dialog" role="dialog" aria-modal="true" aria-labelledby="project-title"><div className="dialog-top"><span className="section-kicker">FIELD REPORT / DAY {String(current.day).padStart(2,'0')}</span><button className="icon-button" aria-label="Close project" onClick={closeProject}><X size={22}/></button></div><div className="dialog-title"><CategoryBadge categories={current.categories}/><h2 id="project-title">{current.title}</h2><StatusBadge status={currentProgress.status} published={Boolean(currentProgress.published)}/></div>
      {editor&&draft?<form className="editor-form" onSubmit={saveProject}><div className="form-pair"><label>Project status<select value={draft.status} onChange={e=>setDraft({...draft,status:e.target.value as Status,published:e.target.value==='complete'?draft.published:0})}>{(['planned','in-progress','complete'] as Status[]).map(s=><option key={s} value={s}>{statusNames[s]}</option>)}</select></label><label>Artifact / demo URL<input type="text" value={draft.artifact_url} onChange={e=>setDraft({...draft,artifact_url:e.target.value})} placeholder="https://… or upload below"/></label></div><label className="upload-area"><Upload size={19}/><span>{busy?'Working…':'Upload a project file'}<small>PNG, JPEG, WebP, PDF · up to 8 MB</small></span><input type="file" accept="image/png,image/jpeg,image/webp,application/pdf" disabled={busy} onChange={e=>{if(e.target.files?.[0])upload(e.target.files[0]);}}/></label><label>Public project write-up<textarea rows={5} value={draft.summary} onChange={e=>setDraft({...draft,summary:e.target.value})} placeholder="Explain the finding and how you reached it. Cite sources with [name](https://…)." maxLength={5000}/></label><div className="form-pair"><label>GitHub source URL<input value={draft.repo_url} onChange={e=>setDraft({...draft,repo_url:e.target.value})} placeholder="https://github.com/…"/></label><label>Evidence / data source URL<input value={draft.evidence_url} onChange={e=>setDraft({...draft,evidence_url:e.target.value})} placeholder="https://…"/></label></div><label>Private progress notes<textarea rows={3} value={draft.notes||''} onChange={e=>setDraft({...draft,notes:e.target.value})} placeholder="Keep working notes here. Only visible in owner mode." maxLength={15000}/></label><label className="publish-check"><input type="checkbox" checked={Boolean(draft.published)} onChange={e=>setDraft({...draft,published:e.target.checked?1:0})}/><span>Publish this completed project<small>Requires a completed status and an artifact. Draft notes remain private.</small></span></label><div className="form-actions"><button className="button secondary" type="button" onClick={()=>setEditor(false)}>Cancel</button><button className="button primary" disabled={busy} type="submit">{busy?'Saving…':'Save project'}<Check size={16}/></button></div></form>:<>
        {currentProgress.published&&currentProgress.artifact_url?<><PublishedArtifact key={currentProgress.artifact_url} project={current} url={currentProgress.artifact_url} sourceUrl={currentProgress.repo_url}/><PublishedSummary summary={currentProgress.summary}/></>:<div className="planned-notice"><Layers3 size={21}/><div><strong>{currentProgress.status==='complete'?'Complete · awaiting publication':currentProgress.status==='in-progress'?'This project is underway.':'This is a planned project.'}</strong><p>{current.deliverable}</p></div></div>}
        <div className="brief-grid"><div><span className="section-kicker">THE OUTPUT</span><p>{current.format}</p></div><div><span className="section-kicker">THE BUILD BUDGET</span><p>{minutes(current.studyMinutes)} study + {minutes(current.buildMinutes[0])}–{minutes(current.buildMinutes[1])} build</p></div></div><div className="brief-section"><span className="section-kicker">LEARNING → APPLICATION</span>{current.learn.map(([id,concept])=><div className="source-row" key={id}><BookOpen size={17}/><div><a href={courseById[id].url} target="_blank" rel="noreferrer">{cleanTitle(courseById[id].title)}<ArrowUpRight size={14}/></a><p>{concept}</p><small>Planned finish · Day {courseById[id].plannedFinish} · reuse thereafter</small></div></div>)}</div>
        {current.study.length > 0 && (
          <div className="brief-section">
            <span className="section-kicker">STUDY SCHEDULE FOR THIS DAY</span>
            {current.study.map(block => (
              <div className="study-row" key={block.course}>
                <div>
                  <a href={courseById[block.course].url} target="_blank" rel="noreferrer">
                    {cleanTitle(courseById[block.course].title)}
                  </a>
                  {block.focus && <><br /><small>{block.focus}</small></>}
                </div>
                <span>{minutes(block.minutes)} · {block.finish ? 'finish / review' : 'continue'}</span>
              </div>
            ))}
          </div>
        )}
        <div className="brief-section"><span className="section-kicker">THE ACTION PLAN</span><ol className="action-plan">{current.steps.map((step,i)=><li key={step}><span>0{i+1}</span><p>{step}</p></li>)}</ol></div><div className="brief-section"><span className="section-kicker">SCOPE & TECHNICAL PRACTICE</span><p>{current.scope}</p><p className="muted">{current.practice}</p></div><div className="brief-section"><span className="section-kicker">EVIDENCE STANDARD</span><p>{current.check}</p><p className="muted">{current.gate}</p><div className="source-links">{current.data.map(([label,url])=><a key={url} href={url} target="_blank" rel="noreferrer">{label}<ArrowUpRight size={13}/></a>)}</div></div>{!!current.dependencies.length&&<div className="brief-section"><span className="section-kicker">BUILDS ON</span><div className="dependency-links">{current.dependencies.map(day=><button key={day} onClick={()=>openProject(projects[day-1])}>Day {String(day).padStart(2,'0')} <ArrowUpRight size={13}/></button>)}</div></div>}
        {session.owner&&<div className="owner-panel">{currentProgress.notes&&<div><span className="section-kicker">PRIVATE NOTES</span><p>{currentProgress.notes}</p></div>}<button className="button primary" onClick={()=>{setDraft(currentProgress);setEditor(true);}}>Update progress & publish<Plus size={16}/></button></div>}
      </>}
    </section></div>}
    {login&&<div className="modal-backdrop"><form className="small-dialog" role="dialog" aria-modal="true" aria-labelledby="login-title" onSubmit={async e=>{e.preventDefault();setBusy(true);try{await api('/api/auth/login',{method:'POST',body:JSON.stringify({key:loginKey})});setLogin(false);setLoginKey('');await refresh();setMessage('Owner mode enabled.');}catch(err){setMessage((err as Error).message);}finally{setBusy(false);}}}><button type="button" className="icon-button close-small" onClick={()=>setLogin(false)} aria-label="Close sign in"><X size={20}/></button><LockKeyhole size={28}/><h2 id="login-title">Owner workspace</h2><p>Enter your private owner access key to manage progress and publish work.</p><label>Owner access key<input autoFocus type="password" value={loginKey} onChange={e=>setLoginKey(e.target.value)} required autoComplete="current-password"/></label><button type="submit" className="button primary" disabled={busy}>{busy?'Signing in…':'Sign in'}<ArrowRight size={16}/></button></form></div>}
    {courseEditor&&<div className="modal-backdrop"><form className="small-dialog" role="dialog" aria-modal="true" aria-labelledby="course-edit-title" onSubmit={async e=>{e.preventDefault();setBusy(true);try{await api(`/api/courses/${courseEditor.id}`,{method:'PUT',body:JSON.stringify(courseDraft)});await refresh();setCourseEditor(null);setMessage('Learning progress saved.');}catch(err){setMessage((err as Error).message);}finally{setBusy(false);}}}><button type="button" className="icon-button close-small" aria-label="Close learning editor" onClick={()=>setCourseEditor(null)}><X size={20}/></button><BookOpen size={27}/><h2 id="course-edit-title">{cleanTitle(courseEditor.title)}</h2><label>Learning status<select value={courseDraft.status} onChange={e=>setCourseDraft({...courseDraft,status:e.target.value as Status})}>{(['planned','in-progress','complete'] as Status[]).map(s=><option key={s} value={s}>{statusNames[s]}</option>)}</select></label>{courseEditor.kind!=='Prerequisite reading'&&<label>Earned credential URL (optional)<input value={courseDraft.credential_url} onChange={e=>setCourseDraft({...courseDraft,credential_url:e.target.value})} placeholder="https://…"/></label>}<p>{courseEditor.credential}</p><button className="button primary" type="submit" disabled={busy}>Save learning progress<Check size={16}/></button></form></div>}
    {message&&<div className="toast" role="status">{message}<button aria-label="Dismiss message" onClick={()=>setMessage('')}><X size={15}/></button></div>}
  </div>;
}

createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>);
