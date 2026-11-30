const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

export const Auth = {
  getSession() {
    try {
      return this.getToken() ? JSON.parse(localStorage.getItem('user') || 'null') : null;
    } catch {
      return null;
    }
  },
  getToken() {
    return localStorage.getItem('token');
  },
  save({ token, ...user }) {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
  },
  clear() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  }
};

async function request(method, path, body) {
  const headers = {};
  const token = Auth.getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body && !(body instanceof FormData)) headers['Content-Type'] = 'application/json';

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined
    });
  } catch {
    throw new Error('Tidak dapat terhubung ke server. Pastikan backend berjalan.');
  }

  const contentType = response.headers.get('content-type') || '';
  const data = response.status === 204
    ? null
    : contentType.includes('application/json')
      ? await response.json()
      : await response.text();

  if (response.status === 401) {
    Auth.clear();
    if (window.location.hash !== '#/login') window.location.hash = '/login';
  }
  if (!response.ok) {
    const message = data && typeof data === 'object' ? data.message : data;
    throw new Error(message || `Permintaan gagal (${response.status}).`);
  }
  return data;
}

const query = (params) => {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') search.set(key, value);
  });
  const result = search.toString();
  return result ? `?${result}` : '';
};

export const API = {
  login: (data) => request('POST', '/auth/login', data),
  register: (data) => request('POST', '/auth/register', data),

  getCourses: (params = {}) => request('GET', `/courses${query(params)}`),
  searchCourses: (keyword, params = {}) =>
    request('GET', `/courses/search${query({ keyword, ...params })}`),
  filterCourses: (params = {}) => request('GET', `/courses/filter${query(params)}`),
  getCourse: (id) => request('GET', `/courses/${id}`),
  getMyCourses: () => request('GET', '/courses/my-courses'),
  createCourse: (data) => request('POST', '/courses', data),
  updateCourse: (id, data) => request('PUT', `/courses/${id}`, data),
  deleteCourse: (id) => request('DELETE', `/courses/${id}`),
  addModule: (courseId, data) => request('POST', `/courses/${courseId}/modules`, data),
  addLesson: (moduleId, data) =>
    request('POST', `/courses/modules/${moduleId}/lessons`, data),
  updateLesson: (lessonId, data) =>
    request('PUT', `/courses/lessons/${lessonId}`, data),
  deleteLesson: (lessonId) =>
    request('DELETE', `/courses/lessons/${lessonId}`),
  reorderLessons: (moduleId, lessonIds) =>
    request('PUT', `/courses/modules/${moduleId}/lessons/order`, { lessonIds }),
  uploadThumbnail: (courseId, file) => {
    const body = new FormData();
    body.append('file', file);
    return request('POST', `/courses/${courseId}/thumbnail`, body);
  },

  enroll: (courseId) => request('POST', `/enrollments/${courseId}`),
  getMyEnrollments: () => request('GET', '/enrollments/my'),
  getInstructorEnrollments: () => request('GET', '/enrollments/instructor/my'),
  getAllEnrollments: () => request('GET', '/enrollments'),
  getLesson: (courseId, lessonId) =>
    request('GET', `/enrollments/${courseId}/lessons/${lessonId}`),
  completeLesson: (courseId, lessonId) =>
    request('POST', `/enrollments/${courseId}/lessons/${lessonId}/complete`),

  getQuizzesByCourse: (courseId) => request('GET', `/quizzes/courses/${courseId}`),
  createQuiz: (courseId, data) => request('POST', `/quizzes/courses/${courseId}`, data),
  submitQuiz: (quizId, data) => request('POST', `/quizzes/${quizId}/submit`, data),

  getAllUsers: () => request('GET', '/users'),
  deleteUser: (id) => request('DELETE', `/users/${id}`),
  updateUserRole: (id, role) => request('PUT', `/users/${id}/role`, { role })
};

export function unwrapPage(result) {
  return Array.isArray(result) ? result : result?.content || [];
}
