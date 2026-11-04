import type { Evidence, VerificationRecord } from "./types";
import { timestampEpoch } from "./time";
export type VerificationState="VERIFIED"|"UNVERIFIED"|"REJECTED"|"NEEDS_REVIEW";
export interface VerificationAssessment{state:VerificationState;applicableRecordIds:string[];reasons:string[];}

/** Checks verification metadata structure; it does not itself verify truth. */
export function assessVerification(targetId:string,evidence:Evidence[],records:VerificationRecord[]):VerificationAssessment{
 const targetEvidence=evidence.some(e=>e.id===targetId), applicable=records.filter(r=>r.targetId===targetId);
 if(!targetEvidence)return {state:"NEEDS_REVIEW",applicableRecordIds:applicable.map(r=>r.id),reasons:["The verification target is not present in the supplied evidence record."]};
 if(!applicable.length)return {state:"UNVERIFIED",applicableRecordIds:[],reasons:["No explicit verification record has been supplied."]};
 const invalid=applicable.filter(r=>!r.id?.trim()||!r.status||timestampEpoch(r.verifiedAt)===null||(r.status==="VERIFIED"&&(!r.verifier?.trim()||!r.method?.trim())));
 if(invalid.length)return {state:"NEEDS_REVIEW",applicableRecordIds:applicable.map(r=>r.id),reasons:["A verification record is incomplete or has an invalid timezone-qualified timestamp."]};
 const latest=[...applicable].sort((a,b)=>timestampEpoch(a.verifiedAt)!-timestampEpoch(b.verifiedAt)!).at(-1)!;
 return {state:latest.status,applicableRecordIds:applicable.map(r=>r.id),reasons:[latest.reason??("Verification state recorded as "+latest.status+".")]};
}
