import type { Evidence, VerificationRecord } from "./types";
export type VerificationState="VERIFIED"|"UNVERIFIED"|"REJECTED"|"NEEDS_REVIEW";
export interface VerificationAssessment{state:VerificationState;applicableRecordIds:string[];reasons:string[];}

/** Require timezone-qualified ISO-8601 timestamps for deterministic chronology. */
function timestampEpoch(value: unknown): number | null {
 if(typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/i.test(value)) return null;
 const epoch=Date.parse(value);
 return Number.isFinite(epoch)?epoch:null;
}

/** Checks verification metadata structure; it does not itself verify truth. */
export function assessVerification(targetId:string,evidence:Evidence[],records:VerificationRecord[]):VerificationAssessment{
 const targetEvidence=evidence.some(e=>e.id===targetId), applicable=records.filter(r=>r.targetId===targetId);
 if(!targetEvidence)return {state:"NEEDS_REVIEW",applicableRecordIds:applicable.map(r=>r.id),reasons:["The verification target is not present in the supplied evidence record."]};
 if(!applicable.length)return {state:"UNVERIFIED",applicableRecordIds:[],reasons:["No explicit verification record has been supplied."]};
 const invalid=applicable.filter(r=>!r.id?.trim()||!r.status||timestampEpoch(r.verifiedAt)===null||(r.status==="VERIFIED"&&(!r.verifier?.trim()||!r.method?.trim())));
 if(invalid.length)return {state:"NEEDS_REVIEW",applicableRecordIds:applicable.map(r=>r.id),reasons:["A verification record is incomplete or has an invalid timezone-qualified timestamp."]};
 const latest=[...applicable].sort((a,b)=>timestampEpoch(a.verifiedAt)!-timestampEpoch(b.verifiedAt)!).at(-1)!;
 return {state:latest.status,applicableRecordIds:applicable.map(r=>r.id),reasons:[latest.reason??\`Verification state recorded as \${latest.status}.\`]};
}
