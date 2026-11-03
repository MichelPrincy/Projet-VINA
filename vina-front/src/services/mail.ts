import {apiFetch, mapApiUser, setToken, type ApiUser} from './vinaApi';
import type {OnboardingAnswers, ProjectPrivilege} from '../types';

export interface MailLink {kind:'registration'|'invitation';token:string;}
export function readMailLink():MailLink|null {
  const params=new URLSearchParams(window.location.hash.replace(/^#/,''));
  for(const kind of ['registration','invitation'] as const){const token=params.get(kind);if(token)return{kind,token};}
  return null;
}
export function clearMailLink(){window.history.replaceState(null,'',window.location.pathname+window.location.search);}
export interface ProjectInvitation {privilege:ProjectPrivilege;id:number;id_projet:number;email:string;status:'pending'|'accepted'|'revoked'|'expired';created_at:string;sent_at:string;expires_at:string;accepted_at:string|null;}
export interface GmailStatus {email:string;configured:boolean;source:'personal'|'server'|null;}
export const getMailAccount=()=>apiFetch<GmailStatus>('/users/me/mail-account');
export const authorizeGmail=(app_password:string)=>apiFetch<GmailStatus>('/users/me/mail-account',{method:'PUT',body:JSON.stringify({app_password})});
export const disconnectGmail=()=>apiFetch<void>('/users/me/mail-account',{method:'DELETE'});
export const listInvitations=(projectId:string)=>apiFetch<ProjectInvitation[]>(`/projects/${projectId}/invitations`);
export const inviteByEmail=(projectId:string,email:string,privilege:ProjectPrivilege="viewer")=>apiFetch<ProjectInvitation>(`/projects/${projectId}/invitations`,{method:'POST',body:JSON.stringify({email,privilege})});
export const resendInvitation=(id:number)=>apiFetch<ProjectInvitation>(`/invitations/${id}/resend`,{method:'POST'});
export const revokeInvitation=(id:number)=>apiFetch<void>(`/invitations/${id}`,{method:'DELETE'});
export const removeMember=(projectId:string,userId:string)=>apiFetch<void>(`/projects/${projectId}/members/${userId}`,{method:'DELETE'});
export const inspectRegistration=(token:string,signal?:AbortSignal)=>apiFetch<{email:string;nom_utilisateur:string;expires_at:string}>('/users/registration/inspect',{method:'POST',body:JSON.stringify({token}),signal});
export const inspectInvitation=(token:string,signal?:AbortSignal)=>apiFetch<{email:string;project_name:string;inviter_name:string;account_exists:boolean;status:string;expires_at:string}>('/invitations/inspect',{method:'POST',body:JSON.stringify({token}),signal});
export const acceptInvitation=(token:string)=>apiFetch<{project_id:number;message:string}>('/invitations/accept',{method:'POST',body:JSON.stringify({token})});
export async function completeRegistration(token:string,answers:OnboardingAnswers){
  const data=await apiFetch<{access_token:string;user:ApiUser;joined_project_id:number|null;invitation_warning:string|null}>('/users/registration/complete',{method:'POST',body:JSON.stringify({token,answers})});
  setToken(data.access_token);
  return{user:mapApiUser(data.user),projectId:data.joined_project_id,warning:data.invitation_warning};
}

export const changeMemberPrivilege=(projectId:string,userId:string,privilege:ProjectPrivilege)=>apiFetch(`/projects/${projectId}/members/${userId}/privilege`,{method:"PATCH",body:JSON.stringify({privilege})});
export const changeInvitationPrivilege=(id:number,privilege:ProjectPrivilege)=>apiFetch<ProjectInvitation>(`/invitations/${id}/privilege`,{method:"PATCH",body:JSON.stringify({privilege})});
