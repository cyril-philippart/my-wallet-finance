import "server-only";
import {database} from "./database.js";

export type WealthEventType="MARKET"|"NEWS"|"POKEMON"|"NOTE";
export interface WealthEvent{id:string;date:string;title:string;description:string|null;type:WealthEventType}

export async function getWealthEvents(userId:string):Promise<WealthEvent[]>{const result=await database.query<{id:string;date:string;title:string;description:string|null;type:WealthEventType}>(`SELECT id,event_day::text date,title,description,event_type type FROM wealth_events WHERE user_id=$1 ORDER BY event_day,id`,[userId]);return result.rows;}
