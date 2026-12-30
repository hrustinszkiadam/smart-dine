import {
  type Employee,
  newEmployeeSchema,
  pinSchema,
} from '@smartdine/contracts';
import { Pencil, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type ReactNode, type SubmitEvent, useState } from 'react';
import { Button, IconButton } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input } from '@/components/ui/field';
import { api } from '@/lib/api/browser';
import {
  addEmployee,
  changeEmployee,
  deactivateEmployee,
  listEmployees,
} from '@/lib/api/generated';
import { useOwner } from '../owner-context';
import { ownerProblem, useOwnerChange, useOwnerQuery } from '../owner-data';
import { Loaded, Problem } from '../parts';

export function Employees() {
  const t = useTranslations('Owner.staff');
  const { restaurantId } = useOwner();
  const employees = useOwnerQuery(['employees'], (signal) =>
    listEmployees({ client: api, path: { restaurantId }, signal }),
  );
  return (
    <section
      aria-labelledby="employees"
      className="flex flex-col items-start gap-4"
    >
      <h2 id="employees" className="type-title">
        {t('employees')}
      </h2>
      <p className="max-w-[55ch] text-on-bg-muted">{t('employeesText')}</p>
      <Loaded query={employees}>
        {({ items }) =>
          items.length === 0 ? (
            <p>{t('noEmployees')}</p>
          ) : (
            <ul className="w-full divide-y divide-line border-y border-line">
              {items.map((employee) => (
                <li
                  key={employee.id}
                  className="flex items-center justify-between gap-4 py-2"
                >
                  <span className="wrap-anywhere">{employee.name}</span>
                  <EmployeeDialog
                    employee={employee}
                    trigger={
                      <IconButton label={t('edit', { name: employee.name })}>
                        <Pencil aria-hidden size={20} strokeWidth={1.75} />
                      </IconButton>
                    }
                  />
                </li>
              ))}
            </ul>
          )
        }
      </Loaded>
      <EmployeeDialog
        trigger={
          <Button variant="secondary">
            <Plus aria-hidden size={20} strokeWidth={1.75} />
            {t('addEmployee')}
          </Button>
        }
      />
    </section>
  );
}

function EmployeeDialog({
  trigger,
  employee,
}: {
  trigger: ReactNode;
  employee?: Employee;
}) {
  const t = useTranslations('Owner');
  const [isOpen, setIsOpen] = useState(false);
  return (
    <Dialog
      trigger={trigger}
      open={isOpen}
      onOpenChange={setIsOpen}
      title={employee ? employee.name : t('staff.addEmployee')}
      closeLabel={t('close')}
    >
      <EmployeeForm employee={employee} onDone={() => setIsOpen(false)} />
    </Dialog>
  );
}

function EmployeeForm({
  employee,
  onDone,
}: {
  employee?: Employee;
  onDone: () => void;
}) {
  const t = useTranslations('Owner');
  const problems = useTranslations('Owner.problems');
  const [name, setName] = useState(employee?.name ?? '');
  const [pin, setPin] = useState('');
  const [wasSent, setWasSent] = useState(false);

  const isNameWrong = !newEmployeeSchema.shape.name.safeParse(name).success;
  const keepsPin = employee !== undefined && pin === '';
  const isPinWrong = !keepsPin && !pinSchema.safeParse(pin).success;

  const saving = useOwnerChange<{ name: string; pin: string }, unknown>(
    (input, path) =>
      employee
        ? changeEmployee({
            client: api,
            path: { ...path, employeeId: employee.id },
            body: { name: input.name, pin: input.pin || undefined },
          })
        : addEmployee({ client: api, path, body: input }),
    { isPublic: false },
  );
  const leaving = useOwnerChange(
    (employeeId: string, path) =>
      deactivateEmployee({ client: api, path: { ...path, employeeId } }),
    { isPublic: false },
  );

  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    setWasSent(true);
    if (isNameWrong || isPinWrong || saving.isPending) return;
    saving.mutate({ name: name.trim(), pin }, { onSuccess: onDone });
  };

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      <Field
        label={t('staff.name')}
        error={wasSent && isNameWrong ? t('staff.nameWrong') : undefined}
      >
        <Input
          autoComplete="off"
          maxLength={100}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </Field>
      <Field
        label={t(employee ? 'staff.newPin' : 'staff.pin')}
        hint={t(employee ? 'staff.newPinHint' : 'staff.pinHint')}
        error={wasSent && isPinWrong ? t('staff.pinWrong') : undefined}
      >
        <Input
          inputMode="numeric"
          autoComplete="off"
          maxLength={4}
          value={pin}
          onChange={(event) => setPin(event.target.value)}
          className="max-w-32 tabular-nums"
        />
      </Field>
      <Problem error={saving.error} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        {employee && (
          <ConfirmDialog
            trigger={
              <Button
                type="button"
                variant="quiet"
                className="px-2 text-danger"
              >
                {t('staff.deactivate')}
              </Button>
            }
            title={t('staff.deactivateTitle', { name: employee.name })}
            description={t('staff.deactivateText')}
            confirmLabel={t('staff.deactivate')}
            keepLabel={t('keep')}
            failedText={(error) => problems(ownerProblem(error))}
            onConfirm={() => leaving.mutateAsync(employee.id)}
            onDone={onDone}
          />
        )}
        <Button type="submit" isLoading={saving.isPending} className="ml-auto">
          {t('save')}
        </Button>
      </div>
    </form>
  );
}
