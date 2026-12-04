import example from '../../../contracts/roadmap-v1.example.json'
import type { Roadmap, Stage } from './roadmap'

const campus = example as Roadmap
export const campusIdea = campus.idea

const sampleStages = [
  [
    ['Define the manual workflow', 'Write down the inputs, the result, and who owns each handoff.', 'Everyone can follow one written process.'],
    ['Run a small pilot', 'Use a shared worksheet to run one real case from intake to completion.', 'A participant gets the intended result.'],
    ['Document the routine', 'Record the timing, owner, exceptions, and handover steps.', 'A second person completes a case using the notes.'],
  ],
  [
    ['Map the intake form', 'Choose the minimum fields needed to start and track a case.', 'A test submission contains enough information to act.'],
    ['Connect a review queue', 'Route submissions into a shared queue with owner and status fields.', 'A reviewer can accept and close a submission.'],
    ['Pilot with a small group', 'Invite a few users and measure progress from submission to outcome.', 'The group finishes a case and records feedback.'],
  ],
  [
    ['Define the data and screens', 'Sketch the main screens, record states, and access rules.', 'The sketches cover the happy path and one exception.'],
    ['Build one working path', 'Implement the smallest version that saves a record and produces the intended outcome.', 'A test user can finish the path with realistic sample data.'],
    ['Verify and release a pilot', 'Test access, failure recovery, and the end-to-end workflow before inviting users.', 'A pilot user completes the workflow and feedback is captured.'],
  ],
]

export function makeFixture(idea: string): Roadmap {
  const id = 'fixture-' + crypto.randomUUID()
  if (idea === campusIdea) return { ...campus, id }
  const options = [
    ['Manual pilot', 'Deliver the outcome using a staff-led process.', 'More manual coordination.', 'beginner', 'Can start with existing local tools.'],
    ['Form and review queue', 'Standardize intake and track completion in a shared queue.', 'Depends on the form provider’s limits.', 'intermediate', 'Form or automation limits may incur fees.'],
    ['Custom web workflow', 'Build a dedicated interface around the project’s core outcome.', 'More code to maintain.', 'advanced', 'Hosting may incur fees.'],
  ] as const
  return {
    version: '1', id, title: 'Project planning sample', idea,
    plans: options.map(([name, summary, tradeoff, difficulty, costSummary], index) => ({
      id: 'plan-' + (index + 1), name, summary, tradeoff, difficulty, costSummary,
      stages: sampleStages[index].map(([title, action, doneWhen], step): Stage => ({
        id: 'step-' + (step + 1), title, action, doneWhen, tools: [],
        why: 'This step gives you a concrete result to check before moving on.',
      })),
    })),
  }
}
