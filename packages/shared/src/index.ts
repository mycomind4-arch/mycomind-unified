export type RunStatus = 'queued'|'checkpointing'|'writing_checks'|'building'|'verifying'|'fixing'|'verified'|'unverified'|'failed'|'cancelled';
export type AgentEvent = {type:'message';text:string}|{type:'command';command:string;status:'started'|'completed'|'failed';exitCode?:number;output?:string}|{type:'file_change';changes:{path:string;kind:'add'|'update'|'delete'}[]}|{type:'error';message:string};
export type ProjectSummary = {id:string;slug:string;name:string;path:string};
