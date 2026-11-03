import {apiFetch} from './vinaApi';
import type {ProjectAlert, ProjectHealth} from '../types/ai';
export const getProjectHealth = (id: string, signal?: AbortSignal) => apiFetch<ProjectHealth>(`/alerts/projects/${id}/health`, {signal});
export const refreshAlerts = (id: string) => apiFetch<ProjectHealth>(`/alerts/projects/${id}/refresh`, {method: 'POST'});
export const getAlerts = (id: string, active = true, signal?: AbortSignal) => apiFetch<ProjectAlert[]>(`/alerts/projects/${id}?active=${active}`, {signal});
export const acknowledgeAlert = (id: number) => apiFetch(`/alerts/${id}/acknowledge`, {method: 'POST'});
