/** Notification scheduling port; prod adapter is expoScheduler (channel.ts), tests use a fake. */
export type Scheduler = {
  cancel(id: string): Promise<void>;
  schedule(id: string, title: string, body: string, trigger: Date | { hour: number; minute: number }): Promise<void>;
};
