/* AGNEE public website. Content is managed in data/site-content.json. */
(() => {
  const $ = (selector, root=document) => root.querySelector(selector);
  const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  // GitHub Pages hosts this site under /agnee-sports-club/, not at the domain root.
  // Resolve CMS paths against the deployed site directory.
  const imageURL = value => {
    if (!value) return "";
    const raw = String(value).trim();
    if (/^(?:https?:|data:|blob:|\/\/)/i.test(raw)) return raw;
    return new URL(raw.replace(/^\/+/, ""), document.baseURI).href;
  };
  const setText = (selector, value) => { const el=$(selector); if(el && value) el.textContent=value; };
  const menuToggle=$("#menuToggle"), mainNav=$("#mainNav");
  menuToggle?.addEventListener("click", () => {
    const open=mainNav.classList.toggle("open");
    menuToggle.setAttribute("aria-expanded",String(open));
    menuToggle.setAttribute("aria-label",open?"Close navigation":"Open navigation");
  });
  mainNav?.querySelectorAll("a").forEach(link=>link.addEventListener("click",()=>{
    mainNav.classList.remove("open"); menuToggle?.setAttribute("aria-expanded","false");
  }));
  const year=$("#year"); if(year) year.textContent=new Date().getFullYear();

  function renderSports(sports=[]) {
    const grid=$("#sportsGrid"); if(!grid) return;
    const active=document.querySelector(".filter-button.active")?.dataset.filter || "all";
    const term=($("#sportSearch")?.value || "").trim().toLowerCase();
    const visible=sports.filter(s=>s.enabled!==false && (active==="all" || s.category===active) && (s.name||"").toLowerCase().includes(term));
    grid.innerHTML=visible.map((s,i)=>'<article class="sport-card '+(s.featured?'sport-featured':'')+'" data-type="'+escapeHTML(s.category)+'" data-name="'+escapeHTML((s.name||"").toLowerCase())+'"><img loading="lazy" src="'+escapeHTML(imageURL(s.image))+'" alt="'+escapeHTML(s.name)+'"><div class="sport-overlay"></div><div class="sport-number">'+String(i+1).padStart(2,"0")+'</div><div class="sport-info"><span>'+escapeHTML(s.category==="team"?"TEAM SPORT":"INDIVIDUAL SPORT")+'</span><h3>'+escapeHTML((s.name||"").toUpperCase())+'</h3><p>'+escapeHTML(s.tagline)+'</p></div><span class="sport-arrow" aria-hidden="true">↗</span></article>').join("");
    const empty=$("#sportsEmpty"); if(empty) empty.hidden=visible.length!==0;
    document.querySelectorAll(".filter-button").forEach(b=>b.classList.toggle("active",b.dataset.filter===active));
  }
  function renderEvents(events=[]) {
    const section=$("#events"); if(!section || !events.length) return;
    const e=events.filter(x=>x.status!=="hidden").sort((a,b)=>(a.date||"").localeCompare(b.date||""))[0];
    if(!e) return;
    const copy=$(".event-feature-copy",section), photo=$(".event-feature-image img",section);
    if(copy) copy.innerHTML='<span class="event-label"><i></i> '+escapeHTML((e.status||"EVENT").replaceAll("-"," ").toUpperCase())+'</span><h3>'+escapeHTML(e.title||"AGNEE EVENT")+'</h3><p>'+escapeHTML(e.description||"")+(e.date?"<br><br>"+escapeHTML(e.date):"")+(e.location?" · "+escapeHTML(e.location):"")+'</p><a href="#join" class="text-link">Get involved <span>↗</span></a>';
    if(photo && e.image) { photo.src=imageURL(e.image); photo.alt=e.title||"AGNEE event"; }
    const side=$(".section-side-copy",section); if(side) side.textContent="Confirmed events, registrations and club announcements.";
  }
  function renderResults(results=[]) {
    const board=$(".scoreboard"); if(!board || !results.length) return;
    const items=results.map(r=>'<div class="score-empty"><span class="score-icon">↗</span><strong>'+escapeHTML(r.event||r.sport||"RESULT")+'</strong><p>'+escapeHTML(r.teamA||"")+' '+escapeHTML(r.scoreA||"")+' — '+escapeHTML(r.scoreB||"")+' '+escapeHTML(r.teamB||"")+(r.status?" · "+escapeHTML(r.status):"")+'</p></div>').join("");
    const old=$(".score-empty",board); if(old) old.outerHTML=items;
  }
  function renderTeams(teams=[]) {
    const host=$("#teams .team-placeholder"); if(!host || !teams.length) return;
    teams=teams.filter(t=>(t.sport||"").toLowerCase()!=="media");
    host.innerHTML=teams.map((t,i)=>{
      const isMedia=(t.sport||"").toLowerCase()==="media";
      const isFeaturedHead=/^(ayush mathur|zaid quadri)$/i.test((t.name||"").replace(/^Dr\.\s*/i,"").trim());
      const initial=escapeHTML((t.name||"A").replace(/^Dr\.\s*/i,"").slice(0,1).toUpperCase());
      const phone=t.phone?'<a class="coordinator-phone" href="tel:'+escapeHTML(t.phone.replace(/[^+0-9]/g,""))+'">'+escapeHTML(t.phone)+'</a>':"";
      return '<article class="team-person team-featured'+(isFeaturedHead?' team-photo-featured':'')+'"><div class="team-mark">'+(t.photo?'<img loading="lazy" src="'+escapeHTML(imageURL(t.photo))+'" alt="'+escapeHTML(t.name)+'">':initial)+'</div><div class="team-person-details"><span class="team-role-badge">'+escapeHTML(t.role||"Head of Sport")+'</span><button class="team-name-trigger" type="button" data-team-index="'+i+'">'+escapeHTML(t.name)+'</button><p class="team-sport-label"><strong>'+ (isMedia?'AREA':'SPORT') +'</strong> · '+escapeHTML(t.sport||"")+(phone?'<br>'+phone:'')+'</p><p class="team-bio">'+escapeHTML(t.bio||"Supporting AGNEE sports activities and encouraging participation, teamwork and sportsmanship.")+'</p></div></article>';
    }).join("");
    host.querySelectorAll(".team-name-trigger").forEach(button=>button.addEventListener("click",()=>openTeamProfile(teams[Number(button.dataset.teamIndex)])));
  }
  function renderMediaTeam(items=[]) {
    // Protected profile: kept in site code, outside the editable CMS list.
    const protectedMediaLead = {
      name: "Umar Fazal",
      role: "Head of IT Cell & Media",
      group: "leadership",
      photo: "/assets/uploads/WhatsApp Image 2026-12-07 at 1.13.34 PM.jpeg",
      bio: "Leading AGNEE's technology, website, digital systems and media direction."
    };
    const leaders=[protectedMediaLead,...items.filter(person=>person.group==="leadership" && !/umar fazal/i.test(person.name||""))];
    const handlers=items.filter(person=>person.group==="handler");
    const card=person=>{
      const name=escapeHTML(person.name||"");
      const role=escapeHTML(person.role||"MEDIA TEAM");
      const photo=person.photo?'<img loading="lazy" src="'+escapeHTML(imageURL(person.photo))+'" alt="'+name+'">':escapeHTML((person.name||"A").trim().slice(0,1).toUpperCase())+'<span>✳</span>';
      return '<article class="team-person media-person'+(person.group==="leadership" && /umar fazal/i.test(person.name||"")?' media-lead':'')+'"><div class="team-mark">'+photo+'</div><div class="team-person-details"><span class="team-role-badge">'+role+'</span><h3>'+name+'</h3><p>'+escapeHTML(person.bio||"AGNEE Media & IT team member")+'</p></div></article>';
    };
    const leadershipHost=$("#mediaLeadershipGrid");
    const handlersHost=$("#mediaHandlersGrid");
    if(leadershipHost) leadershipHost.innerHTML=leaders.map(card).join("");
    if(handlersHost) handlersHost.innerHTML=handlers.map(card).join("");
    const banner=$("#mediaCinematicPhoto");
    const bannerPerson=leaders.find(person=>person.photo);
    if(banner && bannerPerson){banner.src=imageURL(bannerPerson.photo);banner.alt=(bannerPerson.name||"AGNEE")+" — Media & IT";}
  }
  function openTeamProfile(person) {
    const modal=$("#profileModal"); if(!modal || !person) return;
    $("#profileModalRole").textContent=person.role||""; $("#profileModalRole").hidden=!person.role;
    $("#profileModalName").textContent=person.name||"";
    $("#profileModalSport").textContent=person.sport||"";
    $("#profileModalBio").textContent=person.bio||"Supporting AGNEE sports activities and encouraging participation, teamwork and sportsmanship.";
    const photo=$("#profileModalPhoto"); photo.innerHTML=person.photo?'<img src="'+escapeHTML(imageURL(person.photo))+'" alt="'+escapeHTML(person.name)+'">':"";
    const phone=$("#profileModalPhone");
    if(person.phone){phone.hidden=false;phone.href="tel:"+person.phone.replace(/[^+0-9]/g,"");phone.textContent=person.phone;}else phone.hidden=true;
    modal.classList.add("is-open"); modal.setAttribute("aria-hidden","false"); document.body.classList.add("profile-modal-open");
  }
  function closeTeamProfile() {
    const modal=$("#profileModal"); if(!modal) return;
    modal.classList.remove("is-open"); modal.setAttribute("aria-hidden","true"); document.body.classList.remove("profile-modal-open");
  }
  document.querySelectorAll("[data-profile-close]").forEach(el=>el.addEventListener("click",closeTeamProfile));
  document.addEventListener("keydown",event=>{if(event.key==="Escape")closeTeamProfile();});
  function renderPatrons(items=[], mediaItems=[], teamItems=[]) {
    const host=$("#patronsGrid"), track=$("#leadershipSliderTrack");
    if(!host || !track) return;
    const mediaLead=mediaItems.filter(person=>person.group==="leadership");
    const umar={name:"Umar Fazal",role:"Head of IT Cell & Media",department:"AGNEE · Media & Digital Presence",photo:"/assets/uploads/WhatsApp Image 2026-12-07 at 1.13.34 PM.jpeg",bio:"Leading AGNEE's technology, website, digital systems and media direction."};
    const bhupendra=mediaLead.find(person=>/bhupendra singh/i.test(person.name||""))||{};
    const findPatron=pattern=>items.find(person=>pattern.test(person.name||""))||{};
    const findTeam=pattern=>teamItems.find(person=>pattern.test(person.name||""))||{};
    const zaid=findTeam(/zaid quadri/i), surya=findTeam(/surya krishnakumar/i);
    const vipin=findPatron(/vipin kumar varshney/i), vivek=findPatron(/vivek rawat/i), prabhu=findPatron(/prabhu/i), patil=findPatron(/patil suresh/i);
    const leaders=[
      umar,
      {...bhupendra,department:"AGNEE · Social Media & Communication"},
      prabhu,
      patil,
      vivek,
      vipin,
      zaid,
      surya
    ];
    track.innerHTML=leaders.map((p,index)=>'<article class="patron-card leadership-slide'+(/umar fazal|prabhu|patil suresh|vivek rawat|vipin kumar varshney/i.test(p.name||"")?' is-signature-profile':'')+'" aria-label="Leader '+(index+1)+' of '+leaders.length+'"><div class="patron-photo-slot">'+(p.photo?'<img loading="lazy" src="'+escapeHTML(imageURL(p.photo))+'" alt="'+escapeHTML(p.name)+'">':'<span>PHOTO<br>TO BE ADDED</span>')+'</div><div class="patron-copy"><span class="team-role-badge">'+escapeHTML(p.role||"LEADERSHIP")+'</span><h3>'+escapeHTML(p.name||"")+'</h3><p class="patron-department">'+escapeHTML(p.department||"")+'</p><p>'+escapeHTML(p.bio||"")+'</p></div></article>').join("");
    const dots=$("#leadershipSliderDots"), count=$("#leadershipSliderCount"), prev=$("#leadershipPrev"), next=$("#leadershipNext");
    if(dots) dots.innerHTML=leaders.map((p,i)=>'<button type="button" class="leadership-slider-dot'+(i===0?' is-active':'')+'" data-slide="'+i+'" aria-label="Show '+escapeHTML(p.name)+'"></button>').join("");
    const update=()=>{
      const index=Math.max(0,Math.min(leaders.length-1,Math.round(track.scrollLeft/Math.max(1,track.clientWidth))));
      if(count) count.textContent=String(index+1).padStart(2,"0")+" / "+String(leaders.length).padStart(2,"0");
      dots?.querySelectorAll(".leadership-slider-dot").forEach((dot,i)=>dot.classList.toggle("is-active",i===index));
      if(prev) prev.disabled=index===0;
      if(next) next.disabled=index===leaders.length-1;
    };
    const go=index=>track.scrollTo({left:index*track.clientWidth,behavior:"smooth"});
    prev?.addEventListener("click",()=>go(Math.max(0,Math.round(track.scrollLeft/Math.max(1,track.clientWidth))-1)));
    next?.addEventListener("click",()=>go(Math.min(leaders.length-1,Math.round(track.scrollLeft/Math.max(1,track.clientWidth))+1)));
    dots?.addEventListener("click",event=>{const dot=event.target.closest("[data-slide]");if(dot)go(Number(dot.dataset.slide));});
    track.addEventListener("scroll",update,{passive:true});
    window.addEventListener("resize",update);
    update();
  }
  function renderInstitutionalLogos(site={}) {
    [["vimsLogo",site.vimsLogo]].forEach(([id,url])=>{
      const img=$("#"+id); if(!img) return;
      const slot=img.closest(".institutional-logo-slot"), fallback=slot?.querySelector("span");
      if(url){img.src=imageURL(url);img.hidden=false;if(fallback)fallback.hidden=true;}
      else {img.removeAttribute("src");img.hidden=true;if(fallback)fallback.hidden=false;}
    });
    if(site.agneeLogo){
      const brandLogo=$(".brand-logo");
      if(brandLogo) brandLogo.src=imageURL(site.agneeLogo);
    }
  }
  function renderGallery(items=[]) {
    const grid=$(".gallery-grid"); if(!grid || !items.length) return;
    grid.innerHTML=items.filter(x=>x.image).slice(0,9).map((g,i)=>'<figure class="'+(i===0?'gallery-large':'')+'"><img loading="lazy" src="'+escapeHTML(imageURL(g.image))+'" alt="'+escapeHTML(g.alt||g.caption||"AGNEE gallery photo")+'"><figcaption>'+escapeHTML(g.caption||"AGNEE MOMENT")+' <span>'+String(i+1).padStart(2,"0")+'</span></figcaption></figure>').join("");
    const note=$(".gallery-disclaimer"); if(note) note.hidden=true;
  }
  document.querySelectorAll(".filter-button").forEach(button=>button.addEventListener("click",()=>{
    document.querySelectorAll(".filter-button").forEach(b=>b.classList.remove("active"));
    button.classList.add("active"); refreshSports();
  }));
  $("#sportSearch")?.addEventListener("input",refreshSports);
  let savedSports=[];
  function refreshSports(){renderSports(savedSports);}
  fetch("data/site-content.json?v=agnee-logo-upload-1", {cache:"no-store"}).then(response=>{if(!response.ok) throw new Error("Content unavailable"); return response.json();}).then(data=>{
    const site=data.site||{};
    const announcement=$(".announcement"); if(announcement && site.announcement) announcement.lastElementChild.textContent=site.announcement;
    const h1=$(".hero h1"); if(h1 && site.heroHeading) { const parts=site.heroHeading.split(" JUST "); h1.innerHTML=parts.length>1?escapeHTML(parts[0])+"<br><em>JUST "+escapeHTML(parts.slice(1).join(" JUST "))+"</em>":escapeHTML(site.heroHeading); }
    setText(".hero-lead",site.heroLead);
    if(site.heroImage) { const hero=$(".hero-image"); if(hero) hero.style.backgroundImage='url("'+imageURL(site.heroImage).replace(/["\\]/g,"")+'")'; }
    setText(".about-section .section-title",site.aboutHeading);
    setText(".about-section .large-copy",site.aboutLead);
    const paragraphs=$(".about-copy"); if(paragraphs && Array.isArray(site.aboutParagraphs) && site.aboutParagraphs.length) paragraphs.querySelectorAll("p").forEach((p,i)=>{if(site.aboutParagraphs[i]) p.textContent=site.aboutParagraphs[i];});
    savedSports=Array.isArray(data.sports)?data.sports:[]; renderSports(savedSports);
    renderEvents(data.events); renderResults(data.results); renderInstitutionalLogos(site); renderPatrons(data.patrons, data.mediaTeam||[], data.teams||[]); renderTeams(data.teams); renderMediaTeam(data.mediaTeam||[]); renderGallery(data.gallery);
  }).catch(error=>console.warn("AGNEE content could not be loaded:",error));

  const form=$("#joinForm");
  form?.addEventListener("submit",event=>{
    event.preventDefault();
    const help=$("#formHelp");
    if(help) help.textContent="Online registration is not connected yet. Please contact the AGNEE team through its verified official channel.";
  });
})();