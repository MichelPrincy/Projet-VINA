import {useState, useRef, useEffect, useCallback, type PointerEvent as ReactPointerEvent} from 'react';
import {ColumnId, Task, PhysicalDragSession} from '../types';

interface UsePhysicalDragOptions { onDropTask: (taskId: string, targetColId: ColumnId) => void; }

export function usePhysicalDrag({onDropTask}: UsePhysicalDragOptions) {
  const [dragSession,setDragSession]=useState<PhysicalDragSession|null>(null);
  const [hoveredColumnId,setHoveredColumnId]=useState<ColumnId|null>(null);
  const session=useRef<PhysicalDragSession|null>(null);
  const onDrop=useRef(onDropTask);
  onDrop.current=onDropTask;
  const targetAngle=useRef(0);
  const velocity=useRef({x:0,at:0,last:0});
  const dragging=dragSession!==null;

  const getColumn=useCallback((x:number,y:number):ColumnId|null=>{
    for(const el of document.querySelectorAll<HTMLElement>('[data-column-id]')) {
      const r=el.getBoundingClientRect();
      if(x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom)return el.dataset.columnId as ColumnId;
    }
    return null;
  },[]);

  const handleStartTaskDrag=useCallback((e:ReactPointerEvent<HTMLDivElement>,task:Task)=>{
    if(e.button!==0||session.current)return;
    e.preventDefault();e.stopPropagation();
    const card=e.currentTarget.closest('[data-task-card-id]') || e.currentTarget;
    const rect=card.getBoundingClientRect();
    session.current={task,sourceColumnId:task.columnId,cardWidth:rect.width,cardHeight:rect.height,
      grabOffsetX:e.clientX-rect.left,grabOffsetY:e.clientY-rect.top,currentX:e.clientX,currentY:e.clientY,angle:0,angularVel:0};
    velocity.current={x:e.clientX,at:performance.now(),last:0};targetAngle.current=0;
    setDragSession(session.current);setHoveredColumnId(task.columnId);
  },[]);

  useEffect(()=>{
    if(!dragging)return;
    let frame=0,previousTime=performance.now();
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const board=document.querySelector<HTMLElement>('[data-kanban-scroll]');
    const previousSnap=board?.style.scrollSnapType || '';
    if(board)board.style.scrollSnapType='none';
    document.body.classList.add('vina-is-dragging');
    function stop(){session.current=null;cancelAnimationFrame(frame);setDragSession(null);setHoveredColumnId(null);}
    function move(e:PointerEvent){
      const current=session.current;if(!current)return;
      const dt=Math.max(1,performance.now()-velocity.current.at);
      const speed=(e.clientX-velocity.current.x)/dt*16.6;
      targetAngle.current=Math.max(-16,Math.min(16,-speed*0.9));
      velocity.current={x:e.clientX,at:performance.now(),last:speed};
      // Le pointeur est mémorisé immédiatement ; React est actualisé au plus une fois par image.
      session.current={...current,currentX:e.clientX,currentY:e.clientY};
    }
    function tick(now:number){
      const current=session.current;if(!current)return;
      const delta=Math.min(2,Math.max(0.5,(now-previousTime)/16.6));previousTime=now;
      let angularVel=reduced?0:(current.angularVel+(targetAngle.current-current.angle)*0.22*delta)*Math.pow(0.76,delta);
      let angle=reduced?0:current.angle+angularVel*delta;
      targetAngle.current*=0.82;
      if(Math.abs(angle)<0.02&&Math.abs(angularVel)<0.02){angle=0;angularVel=0;}
      const next={...current,angle,angularVel};session.current=next;
      if(board){
        const r=board.getBoundingClientRect();
        if(current.currentY>=r.top&&current.currentY<=r.bottom){
          const edge=48;
          if(current.currentX>r.right-edge&&current.currentX<=r.right)board.scrollLeft+=14;
          else if(current.currentX<r.left+edge&&current.currentX>=r.left)board.scrollLeft-=14;
        }
      }
      setHoveredColumnId(getColumn(current.currentX,current.currentY));
      setDragSession(prev=>prev&&prev.currentX===next.currentX&&prev.currentY===next.currentY&&Math.abs(prev.angle-next.angle)<0.02?prev:next);
      frame=requestAnimationFrame(tick);
    }
    function up(e:PointerEvent){
      const current=session.current;const column=getColumn(e.clientX,e.clientY);
      stop();
      if(current&&column&&column!==current.sourceColumnId)onDrop.current(current.task.id,column);
    }
    function escape(e:KeyboardEvent){if(e.key==='Escape'){e.preventDefault();stop();}}
    window.addEventListener('pointermove',move,{passive:true});
    window.addEventListener('pointerup',up);
    window.addEventListener('pointercancel',stop);
    window.addEventListener('blur',stop);
    window.addEventListener('keydown',escape);
    frame=requestAnimationFrame(tick);
    return()=>{
      cancelAnimationFrame(frame);session.current=null;document.body.classList.remove('vina-is-dragging');
      if(board)board.style.scrollSnapType=previousSnap;
      window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',up);
      window.removeEventListener('pointercancel',stop);window.removeEventListener('blur',stop);window.removeEventListener('keydown',escape);
    };
  },[dragging,getColumn]);

  return {dragSession,hoveredColumnId,handleStartTaskDrag};
}
