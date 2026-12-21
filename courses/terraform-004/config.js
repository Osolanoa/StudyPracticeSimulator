/* HashiCorp Certified: Terraform Associate (004). Independent practice, not official HashiCorp material.
 * Domains follow the public exam content list (Terraform 1.12):
 * https://developer.hashicorp.com/terraform/tutorials/certification-004/associate-review-004
 * The real exam lasts one hour. HashiCorp publishes neither question count, domain weights nor
 * passing score, so the exam sizes and passingScore below are simulator choices.
 */
window.COURSE_CONFIG = {
  id: 'terraform-004',
  name: 'HashiCorp Certified: Terraform Associate (004)',
  shortName: 'Terraform 004',
  description: 'Terraform Associate (004) practice questions with detailed answer explanations.',
  version: '2026-12-21',
  importable: true, /* Questions come from a private file: js/question-import.js */
  questionsPerPractice: 10,
  includePartialPracticeGroup: true,
  shufflePracticeQuestionOrder: true,
  passingScore: 70,
  examQuestionCounts: [20, 40, 60],
  defaultExamCount: 60,
  examTimeMinutes: 60,
  referenceLabel: 'Source',
  conciseFeedback: true,
  domains: [
    { id: 'iac', name: 'Infrastructure as Code' },
    { id: 'fundamentals', name: 'Terraform Fundamentals' },
    { id: 'workflow', name: 'Core Workflow' },
    { id: 'configuration', name: 'Configuration' },
    { id: 'modules', name: 'Modules' },
    { id: 'state', name: 'State Management' },
    { id: 'maintenance', name: 'Maintain Infrastructure' },
    { id: 'hcp', name: 'HCP Terraform' }
  ]
};
