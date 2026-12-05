import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Dialog } from "@radix-ui/themes";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "react-toastify";
import { btnGhost, btnPrimary, inputClass, Labeled } from "./Fields";
import { useWorkspace } from "./WorkspaceStore";

const schema = z.object({
  name: z.string().trim().min(2, "Enter a project name"),
  description: z.string().max(240, "Keep the description under 240 characters"),
  client: z.string().max(80),
  deadline: z.string(),
  goLive: z.string(),
});

type Values = z.infer<typeof schema>;

export default function NewProjectDialog() {
  const { newProjectOpen, setNewProjectOpen, workspace, addProject } = useWorkspace();
  const navigate = useNavigate();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", description: "", client: "", deadline: "", goLive: "" },
  });

  const close = () => {
    reset();
    setNewProjectOpen(false);
  };

  const onSubmit = async (values: Values) => {
    const id = await addProject(values);
    if (!id) return;
    toast.success(`${values.name} created`);
    close();
    navigate({ to: "/projects/$id", params: { id } });
  };

  return (
    <Dialog.Root open={newProjectOpen} onOpenChange={(open) => (open ? setNewProjectOpen(true) : close())}>
      <Dialog.Content maxWidth="520px">
        <Dialog.Title>New {workspace === "client" ? "client" : "company"} project</Dialog.Title>
        <Dialog.Description size="2" mb="4">
          Phases, a project document and details are created automatically.
        </Dialog.Description>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <Labeled label="Project name">
            <input {...register("name")} className={inputClass} placeholder="Project name" autoFocus />
            {errors.name && <span className="text-xs text-active">{errors.name.message}</span>}
          </Labeled>
          {workspace === "client" && (
            <Labeled label="Client">
              <input {...register("client")} className={inputClass} placeholder="Client name" />
            </Labeled>
          )}
          <Labeled label="Short description">
            <textarea {...register("description")} rows={3} className={inputClass} placeholder="What is this project?" />
            {errors.description && <span className="text-xs text-active">{errors.description.message}</span>}
          </Labeled>
          <div className="grid gap-4 sm:grid-cols-2">
            <Labeled label="Deadline">
              <input type="date" {...register("deadline")} className={inputClass} />
            </Labeled>
            <Labeled label="Planned go-live">
              <input type="date" {...register("goLive")} className={inputClass} />
            </Labeled>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={close} className={btnGhost}>
              Cancel
            </button>
            <button type="submit" className={btnPrimary}>
              Create project
            </button>
          </div>
        </form>
      </Dialog.Content>
    </Dialog.Root>
  );
}