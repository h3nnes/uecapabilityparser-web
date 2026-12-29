import { $, component$, useSignal, useVisibleTask$ } from '@builder.io/qwik';
import {
  deleteItem,
  getItemDescription,
  getMultiDescription,
  getToken,
  saveToken,
  setDescription,
} from '~/helpers/edit';
import { StatusHelper } from '~/helpers/status';
import Button from '../inputs/button';
import TextInput from '../inputs/text-input';
import Alert from '../modal/alert';

interface Props {
  /** The multi item, when the view groups more logs */
  multiId?: string;
  /** The selected log */
  logId?: string;
  /** Number of logs in the view */
  logCount: number;
}

/** What can be deleted, asked twice */
type Target = 'log' | 'upload';

/** Shown only if the server allows the changes, they need its admin token */
export default component$((props: Props) => {
  const isSupported = useSignal(false);
  const show = useSignal(false);
  const isBusy = useSignal(false);
  const loaded = useSignal(false);
  const error = useSignal('');
  const toConfirm = useSignal<Target | undefined>();
  const needsToken = useSignal(true);
  const token = useSignal('');
  const description = useSignal('');
  const oldDescription = useSignal('');
  const logDescription = useSignal('');
  const oldLogDescription = useSignal('');
  const showLogDescription = useSignal(false);

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async () => {
    isSupported.value = await StatusHelper.isEditSupported();
  });

  const open = $(async () => {
    toConfirm.value = undefined;
    token.value = '';
    loaded.value = false;
    error.value = '';
    show.value = true;
    isBusy.value = true;
    try {
      if (props.multiId != null) {
        const group = await getMultiDescription(props.multiId);
        description.value = group;
        oldDescription.value = group;
        if (props.logId != null) {
          const log = await getItemDescription(props.logId);
          logDescription.value = log;
          oldLogDescription.value = log;
          showLogDescription.value = props.logCount > 1 || log != group;
        } else {
          logDescription.value = '';
          oldLogDescription.value = '';
          showLogDescription.value = false;
        }
      } else if (props.logId != null) {
        const log = await getItemDescription(props.logId);
        description.value = log;
        oldDescription.value = log;
        logDescription.value = '';
        oldLogDescription.value = '';
        showLogDescription.value = false;
      }
      loaded.value = true;
    } catch (err: any) {
      error.value = err.message;
    }
    isBusy.value = false;
    needsToken.value = !getToken();
  });

  const save = $(async () => {
    if (isBusy.value) return;
    isBusy.value = true;
    error.value = '';
    try {
      if (needsToken.value) saveToken(token.value.trim());
      if (props.multiId != null) {
        const groupChanged = description.value != oldDescription.value;
        if (groupChanged) {
          await setDescription(props.multiId, description.value);
        }
        if (props.logId != null) {
          if (showLogDescription.value) {
            if (logDescription.value != oldLogDescription.value) {
              await setDescription(props.logId, logDescription.value);
            }
          } else if (groupChanged && props.logCount == 1) {
            // There is only one log and its description is shown once
            await setDescription(props.logId, description.value);
          }
        }
      } else if (
        props.logId != null &&
        description.value != oldDescription.value
      ) {
        await setDescription(props.logId, description.value);
      }
      location.reload();
    } catch (err: any) {
      error.value = err.message;
      needsToken.value = !getToken();
      isBusy.value = false;
    }
  });

  const remove = $(async (target: Target) => {
    if (toConfirm.value != target) {
      toConfirm.value = target;
      return;
    }
    if (isBusy.value) return;
    const id = target == 'log' ? props.logId : (props.multiId ?? props.logId);
    if (id == null) return;
    isBusy.value = true;
    error.value = '';
    try {
      if (needsToken.value) saveToken(token.value.trim());
      await deleteItem(id);
      if (target == 'log' && props.multiId != null) {
        location.href = `/view/multi/?id=${encodeURIComponent(props.multiId)}`;
      } else {
        location.href = '/library/';
      }
    } catch (err: any) {
      error.value = err.message;
      needsToken.value = !getToken();
      isBusy.value = false;
    }
  });

  if (!isSupported.value || (props.multiId == null && props.logId == null)) {
    return null;
  }

  const isMulti = props.multiId != null;
  const isDisabled =
    isBusy.value ||
    !loaded.value ||
    (needsToken.value && token.value.trim().length == 0);
  const canDeleteLog = props.logId != null && (!isMulti || props.logCount > 1);

  return (
    <div class="mx-auto w-full max-w-page">
      <div class="flex max-w-48">
        <Button type="button" label="Edit" onClick$={open} />
      </div>
      <Alert title={isMulti ? 'Edit upload' : 'Edit log'} show={show}>
        <form preventdefault:submit onSubmit$={save}>
          {needsToken.value && (
            <TextInput
              label="Admin token"
              password={true}
              value={token.value}
              onText$={(value) => {
                token.value = value;
              }}
            />
          )}
          {loaded.value && (
            <>
              <TextInput
                label="Description"
                value={description.value}
                onText$={(value) => {
                  description.value = value;
                }}
              />
              {isMulti && showLogDescription.value && (
                <TextInput
                  label="Description of the selected log"
                  value={logDescription.value}
                  onText$={(value) => {
                    logDescription.value = value;
                  }}
                />
              )}
            </>
          )}
          {error.value && (
            <p
              role="alert"
              class="mt-2 border-2 border-solid border-red-600 bg-red-50 p-2 text-sm dark:border-red-600/50 dark:bg-red-600/10"
            >
              {error.value}
            </p>
          )}
          <Button type="submit" label="Save" disabled={isDisabled} />
          <div class="flex gap-x-4">
            {canDeleteLog && (
              <Button
                type="button"
                label={
                  toConfirm.value == 'log'
                    ? 'Confirm: delete log'
                    : isMulti
                      ? 'Delete this log'
                      : 'Delete log'
                }
                disabled={isDisabled}
                onClick$={() => remove('log')}
              />
            )}
            {isMulti && (
              <Button
                type="button"
                label={
                  toConfirm.value == 'upload'
                    ? 'Confirm: delete all'
                    : 'Delete upload'
                }
                disabled={isDisabled}
                onClick$={() => remove('upload')}
              />
            )}
          </div>
        </form>
      </Alert>
    </div>
  );
});
