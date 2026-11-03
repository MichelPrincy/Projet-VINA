/** Compare uniquement les formats calendaires connus ; le texte libre reste accepté. */
export function parsedCalendarDate(value: string): number | null {
  let year:number, month:number, day:number;
  const iso=value.match(/^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/);
  const local=value.match(/^(\d{2})[/-](\d{2})[/-](\d{4})$/);
  if(iso){year=Number(iso[1]);month=Number(iso[2]);day=Number(iso[3]);}
  else if(local){year=Number(local[3]);month=Number(local[2]);day=Number(local[1]);}
  else return null;
  const date=new Date(Date.UTC(year,month-1,day));
  return date.getUTCFullYear()===year && date.getUTCMonth()===month-1 && date.getUTCDate()===day ? date.getTime() : null;
}
export function dateOrderInvalid(start: string, end: string): boolean {
  const a=parsedCalendarDate(start), b=parsedCalendarDate(end);
  return a!==null && b!==null && b<a;
}
