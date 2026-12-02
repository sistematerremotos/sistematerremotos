/** Contratos de la API NestJS. Mantener estos nombres sincronizados con apps/api. */
export interface Zone {
  id: string;
  name: string;
}
export type Role = "CITIZEN" | "ADMIN" | "TECHNICAL";
export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  zoneId: string;
}
export type ChecklistCategory = "Hogar" | "Familia" | "Mochila";
export interface ChecklistItem {
  id: string;
  title: string;
  description: string;
  category: ChecklistCategory;
  completed: boolean;
}
export type TopicCategory = "Dudas" | "Propuestas" | "Experiencias";
export interface Topic {
  id: string;
  title: string;
  body: string;
  category: TopicCategory;
  zoneId: string;
  zoneName: string;
  authorId: string;
  authorName: string;
  createdAt: string;
  commentsCount: number;
}
export interface Comment {
  id: string;
  body: string;
  authorId: string;
  authorName: string;
  createdAt: string;
}
export interface TopicDetail extends Topic {
  comments: Comment[];
}
export type ActivityType = "TALLER" | "SIMULACRO" | "VOLUNTARIADO";
export type ActivityStatus = "OPEN" | "CLOSED" | "CANCELLED";
export interface Activity {
  id: string;
  title: string;
  description: string;
  zoneId: string;
  zoneName: string;
  location: string;
  startsAt: string;
  endsAt: string;
  type: ActivityType;
  capacity: number;
  enrolledCount: number;
  status: ActivityStatus;
  createdAt: string;
}
export interface ActivityInput {
  title: string;
  description: string;
  zoneId: string;
  location: string;
  startsAt: string;
  endsAt: string;
  type: ActivityType;
  capacity: number;
  status: ActivityStatus;
}
export type RegistrationStatus = "REGISTERED" | "CANCELLED" | "ATTENDED";
export interface Registration {
  id: string;
  activityId: string;
  userId: string;
  userName: string;
  userEmail: string;
  activity: Activity;
  status: RegistrationStatus;
  registeredAt: string;
}
export interface AuthResponse {
  accessToken: string;
  user: User;
}
export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  zoneId: string;
}
export interface TopicInput {
  title: string;
  body: string;
  category: TopicCategory;
  zoneId: string;
}
export type Section =
  "preparation" | "forum" | "activities" | "registrations" | "admin";
