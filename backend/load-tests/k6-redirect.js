import http from 'k6/http';
import { check } from 'k6';

export const options = {
  stages: [
    { duration: '5s', target: 20 },
    { duration: '15s', target: 50 },
    { duration: '5s', target: 0 }
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<50']
  }
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';
const SHORT_CODE = __ENV.SHORT_CODE || 'gh-port';

export default function () {
  const res = http.get(`${BASE_URL}/${SHORT_CODE}`, {
    redirects: 0
  });

  check(res, {
    'status é 302': (r) => r.status === 302,
    'possui header Location': (r) => Boolean(r.headers.Location)
  });
}
