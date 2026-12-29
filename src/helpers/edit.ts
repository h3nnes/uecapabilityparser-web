import axios from 'axios';
import type {
  IndexLine,
  MultiIndexLine,
  RequestDelete,
  RequestDescription,
} from '~/@types/uecapabilityparser';
import { Endpoints } from './endpoints';

const tokenKey = 'admin-token';

const messages: Record<number, string> = {
  401: 'The token is wrong',
  404: "It doesn't exist anymore",
  503: 'The library is still loading, try again later',
};

/** Only for this tab, it's forgotten when it's closed */
export const getToken = () => sessionStorage.getItem(tokenKey) ?? '';

async function post(action: string, data: RequestDescription | RequestDelete) {
  try {
    await axios.post(Endpoints.STORE + action, data, {
      headers: { Authorization: `Bearer ${getToken()}` },
    });
  } catch (err) {
    const status = axios.isAxiosError(err) ? err.response?.status : undefined;
    if (status == 401) sessionStorage.removeItem(tokenKey);
    const message = messages[status ?? 0];
    if (message) throw new Error(message, { cause: err });
    throw err;
  }
}

export const saveToken = (token: string) =>
  sessionStorage.setItem(tokenKey, token);

export const setDescription = (id: string, description: string) =>
  post('setDescription', { id, description });

export const deleteItem = (id: string) => post('delete', { id });

/** Read the stored description, including the ones hidden in the view */
export const getItemDescription = async (id: string) => {
  const { data } = await axios.get<IndexLine>(Endpoints.STORE + 'getItem', {
    params: { id },
  });
  return data.description ?? '';
};

export const getMultiDescription = async (id: string) => {
  const { data } = await axios.get<MultiIndexLine>(
    Endpoints.STORE + 'getMultiItem',
    { params: { id } },
  );
  return data.description ?? '';
};
