/**
 * Centralized Routing Module
 * Contains all canonical routes for the application to prevent hardcoded navigation strings.
 */
export const Routes = {
  // Public
  home: () => "/",
  login: () => "/login",
  
  // Dashboard Core
  dashboard: () => "/dashboard",
  riskMap: () => "/dashboard/risk-map",
  
  // Investigations
  investigate: () => "/dashboard/investigate",
  investigateConfigure: (repoId: string, owner: string, name: string) => 
    `/dashboard/investigate/configure?repoId=${repoId}&owner=${owner}&repo=${name}`,
  investigatePipeline: (repoId: string, branch: string, investigationId?: string) => 
    `/dashboard/investigate/pipeline?repoId=${repoId}&branch=${branch}${investigationId ? `&investigationId=${investigationId}` : ''}`,
    
  investigations: () => "/dashboard/investigations",
  
  // Repositories
  repositoriesList: () => "/dashboard/repositories",
  repository: (id: string) => `/dashboard/repositories/${id}`,
  repositoryInvestigations: (id: string) => `/dashboard/repositories/${id}/investigations`,
  
  // Dashboard Sections
  findings: () => "/dashboard/findings",
  guardrails: () => "/dashboard/guardrails",
  redTeam: () => "/dashboard/red-team",
  compliance: () => "/dashboard/compliance",
  analytics: () => "/dashboard/analytics",
  copilot: () => "/dashboard/copilot",
  notifications: () => "/dashboard/notifications",
  settings: () => "/dashboard/settings",
  
  // Canonical Result Route (Investigation Details)
  investigationResult: (id: string) => `/dashboard/results/${id}`,
  
  // Scans
  scan: () => "/dashboard/scan",
  scanTimeline: (id: string) => `/dashboard/scan/timeline?id=${id}`
};
