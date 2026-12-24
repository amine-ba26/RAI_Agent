import {
  BriefcaseBusiness,
  LayoutDashboard,
  MessagesSquare,
  Settings,
  ShieldCheck,
  UserCheck,
  UsersRound,
} from 'lucide-react'

export const NAV_ITEMS = [
  { to: '/recruiter/applications', label: 'Candidatures', icon: UsersRound, end: true },
  { to: '/recruiter/jobs', label: "Offres d'emploi", icon: BriefcaseBusiness },
  { to: '/recruiter/assistant', label: 'Assistant IA', icon: MessagesSquare },
  { to: '/recruiter/settings', label: 'Paramètres', icon: Settings },
]

export const ADMIN_NAV_ITEMS = [
  { to: '/admin/dashboard', label: "Vue d'ensemble", icon: LayoutDashboard, end: true },
  { to: '/admin/accounts', label: 'Gestion des comptes', icon: UsersRound },
  { to: '/admin/recruiter-requests', label: 'Demandes recruteur', icon: UserCheck },
]

export const HUMAN_VALIDATION_MESSAGE =
  "Cette analyse est une assistance documentaire générée par une intelligence artificielle. Elle ne constitue pas une décision de recrutement. Les informations doivent être vérifiées et interprétées par un recruteur humain."

export const HUMAN_VALIDATION_REQUIRED = 'Validation humaine requise.'

export const RAI_PRINCIPLES = [
  {
    key: 'equite',
    title: 'Équité',
    description:
      "L'analyse se limite aux informations professionnelles liées au poste. Les critères sensibles sont bloqués à la création d'une offre.",
    icon: 'Scale',
  },
  {
    key: 'non-discrimination',
    title: 'Non-discrimination',
    description:
      "Aucune caractéristique protégée n'est utilisée : genre, âge, origine, religion, santé, handicap, situation familiale, apparence ou orientation sexuelle.",
    icon: 'Ban',
  },
  {
    key: 'transparence',
    title: 'Transparence',
    description:
      'Chaque analyse indique les documents consultés, les citations exactes, les pages disponibles et les limites connues.',
    icon: 'Eye',
  },
  {
    key: 'explicabilite',
    title: 'Explicabilité',
    description:
      "Les preuves sont organisées dans une matrice lisible. Une mention absente n'est jamais présentée comme une évaluation négative.",
    icon: 'Lightbulb',
  },
  {
    key: 'supervision',
    title: 'Supervision humaine',
    description:
      "L'application ne classe, ne note et ne recommande aucun candidat. La validation humaine est requise pour chaque interprétation.",
    icon: 'UserCheck',
  },
  {
    key: 'confidentialite',
    title: 'Confidentialité',
    description:
      'Les accès sont limités selon le rôle. Les coordonnées visibles sont masquées et le recruteur peut supprimer les fichiers.',
    icon: 'Lock',
  },
  {
    key: 'tracabilite',
    title: 'Traçabilité',
    description:
      "Les identifiants internes, les sources, les pages et les conversations permettent de reconstituer le raisonnement documentaire.",
    icon: 'History',
  },
  {
    key: 'limites',
    title: "Limites de l'IA",
    description:
      "L'assistant peut se tromper ou omettre une information. Le masquage automatique ne garantit pas une anonymisation complète. Aucune conformité juridique n'est certifiée.",
    icon: 'AlertTriangle',
  },
]
