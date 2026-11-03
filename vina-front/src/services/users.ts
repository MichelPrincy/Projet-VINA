import { User } from '../types';
import { ApiUser, apiFetch, isDefaultAvatar, fetchCurrentUser } from './vinaApi';

/** PUT /users/{id} : met à jour le profil (nom, email, avatar). Les préférences IA sont persistées côté serveur. */
export async function updateProfile(
  userId: string,
  profile: { name: string; email: string; avatar: string; role?: string; onboarding?: import('../types').OnboardingAnswers | null }
): Promise<User> {
  const avatar = profile.avatar.trim();
  await apiFetch<ApiUser>(`/users/${userId}`, {
    method: 'PUT',
    body: JSON.stringify({
      nom_utilisateur: profile.name.trim(),
      email: profile.email.trim(),
      ...(profile.role?{onboarding:{role:profile.role,projectDomain:profile.onboarding?.projectDomain||'Non renseigné',priorityGoal:profile.onboarding?.priorityGoal||'Non renseigné',teamSize:profile.onboarding?.teamSize||'Non renseigné'}}:{}),
      // L'avatar généré par défaut n'est pas stocké : le serveur garde null et le front le régénère.
      avatar: !avatar || isDefaultAvatar(avatar) ? null : avatar,
    }),
  });
  return fetchCurrentUser();
}
