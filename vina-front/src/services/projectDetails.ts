import type {Project, User} from '../types';
import {apiFetch} from './vinaApi';
import {ApiProject, mapApiProject, buildUsersMap} from './projects';
import {fetchUsers} from './vinaApi';
import {fetchPhases} from './phases';
import {fetchRoles} from './roles';
import {fetchTasks} from './tasks';
import {fetchMilestones} from './milestones';
import {fetchCadreLogique} from './framework';
import {fetchIndicators} from './indicators';
import {fetchRisks} from './risks';
import {fetchEvaluations} from './evaluations';
import {getProjectHealth} from './alerts';

/** Relecture complète après application IA : aucun élément métier stocké seulement en local. */
export async function fetchProjectDetails(id: string, user: User): Promise<Project> {
  const [server,users,phases,roles,tasks,milestones,cadreLogique,indicators,risks,evaluations,health]=await Promise.all([
    apiFetch<ApiProject>(`/projects/${id}`),fetchUsers(),fetchPhases(id),fetchRoles(id),fetchTasks(id),
    fetchMilestones(id),fetchCadreLogique(id),fetchIndicators(id),fetchRisks(id),fetchEvaluations(id),getProjectHealth(id),
  ]);
  return {...mapApiProject(server,buildUsersMap([user,...users]),user),phases,roles,tasks,milestones,cadreLogique,indicators,risks,evaluations,health};
}
