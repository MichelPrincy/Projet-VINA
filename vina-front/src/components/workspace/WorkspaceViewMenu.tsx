import React, {useEffect, useId, useRef, useState} from 'react';
import {ChevronDown, Check} from 'lucide-react';
import type {WorkspaceTab} from './WorkspaceHeader';

export function WorkspaceViewMenu({tabs,value,onChange}: {tabs:{id:WorkspaceTab;label:string;icon:React.ReactNode}[];value:WorkspaceTab;onChange:(id:WorkspaceTab)=>void}){
  const [open,setOpen]=useState(false);
  const container=useRef<HTMLDivElement>(null), trigger=useRef<HTMLButtonElement>(null), menu=useRef<HTMLDivElement>(null);
  const id=useId(),active=tabs.find(tab=>tab.id===value)||tabs[0];
  useEffect(()=>{
    if(!open)return;
    menu.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus();
    const outside=(e:PointerEvent)=>{if(!container.current?.contains(e.target as Node))setOpen(false);};
    const escape=(e:KeyboardEvent)=>{if(e.key==='Escape'){setOpen(false);trigger.current?.focus();}};
    document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape);
    return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);};
  },[open]);
  return <div className="relative" ref={container}>
    <button ref={trigger} type="button" aria-label={`Vues du projet : ${active.label}`} aria-expanded={open} aria-controls={id} aria-haspopup="menu" onClick={()=>setOpen(!open)} className="flex items-center gap-2 rounded-xl border border-slate-300 dark:border-vina-border bg-white dark:bg-vina-surface text-xs font-semibold px-3 py-2 hover:bg-slate-50 dark:hover:bg-vina-raised" onKeyDown={e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();setOpen(true);}}}>{active.icon}<span>{active.label}</span><ChevronDown size={14} className={`transition-transform ${open?'rotate-180':''}`}/></button>
    {open&&<div id={id} ref={menu} role="menu" aria-label="Vues du projet" className="vina-dialog-enter absolute left-0 top-full mt-2 w-56 max-h-[65vh] overflow-y-auto vina-scroll rounded-xl border border-slate-200 dark:border-vina-border bg-white dark:bg-vina-surface shadow-xl p-1.5 z-50" onKeyDown={e=>{
      const items=Array.from(menu.current?.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]')||[]),index=items.indexOf(document.activeElement as HTMLButtonElement);
      let next=index;if(e.key==='ArrowDown')next=(index+1)%items.length;else if(e.key==='ArrowUp')next=(index-1+items.length)%items.length;else if(e.key==='Home')next=0;else if(e.key==='End')next=items.length-1;else if(e.key==='Tab'){setOpen(false);return;}else return;e.preventDefault();items[next]?.focus();
    }}><p className="px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-vina-muted">Espace du projet</p>{tabs.map(tab=><button key={tab.id} role="menuitemradio" aria-checked={tab.id===value} tabIndex={-1} className={`flex w-full items-center gap-3 px-3 py-2.5 rounded-lg text-xs text-left ${tab.id===value?'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-vina-link':'text-slate-600 dark:text-vina-body hover:bg-slate-100 dark:hover:bg-vina-raised'}`} onClick={()=>{onChange(tab.id);setOpen(false);trigger.current?.focus();}}>{tab.icon}<span className="flex-1">{tab.label}</span>{tab.id===value&&<Check size={14}/>}</button>)}</div>}
  </div>;
}
