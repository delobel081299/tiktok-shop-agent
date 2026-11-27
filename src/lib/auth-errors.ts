/** Better Auth error codes → French messages. */
export function authErrorMessage(error: { code?: string; message?: string; status?: number } | null | undefined): string {
  if (!error) return "Une erreur est survenue.";
  if (error.status === 429) return "Trop de tentatives. Patientez quelques minutes avant de réessayer.";
  const map: Record<string, string> = {
    INVALID_EMAIL_OR_PASSWORD: "E-mail ou mot de passe incorrect.",
    EMAIL_NOT_VERIFIED: "Confirmez d’abord votre adresse e-mail : nous venons de vous renvoyer le lien.",
    USER_ALREADY_EXISTS: "Un compte existe déjà avec cette adresse.",
    USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "Un compte existe déjà avec cette adresse.",
    PASSWORD_TOO_SHORT: "Le mot de passe doit contenir au moins 10 caractères.",
    PASSWORD_TOO_LONG: "Le mot de passe est trop long.",
    INVALID_TOKEN: "Ce lien n’est plus valide. Faites une nouvelle demande.",
    INVALID_CODE: "Code invalide.",
    INVALID_TWO_FACTOR_COOKIE: "Session expirée, reconnectez-vous.",
    INVALID_BACKUP_CODE: "Code de secours invalide.",
    INVALID_PASSWORD: "Mot de passe incorrect.",
    ORGANIZATION_ALREADY_EXISTS: "Une marque avec cet identifiant existe déjà.",
    USER_IS_ALREADY_A_MEMBER_OF_THIS_ORGANIZATION: "Cette personne fait déjà partie de l’équipe.",
    USER_IS_ALREADY_INVITED_TO_THIS_ORGANIZATION: "Cette personne a déjà été invitée.",
    YOU_ARE_NOT_ALLOWED_TO_INVITE_USERS_TO_THIS_ORGANIZATION: "Votre rôle ne permet pas d’inviter des membres.",
    INVITATION_NOT_FOUND: "Invitation introuvable ou expirée.",
    YOU_ARE_NOT_THE_RECIPIENT_OF_THE_INVITATION: "Cette invitation a été envoyée à une autre adresse e-mail.",
  };
  return (error.code && map[error.code]) || error.message || "Une erreur est survenue.";
}
