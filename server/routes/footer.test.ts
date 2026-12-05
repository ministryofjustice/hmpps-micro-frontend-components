import request from 'supertest'
import * as cheerio from 'cheerio'
import nock from 'nock'
import { NextFunction, Request } from 'express'
import { App } from 'supertest/types'
import jwt from 'jsonwebtoken'
import config from '../config'
import createApp from '../app'
import { services } from '../services'
import ContentfulService from '../services/contentfulService'
import { getTokenDataMock } from '../../tests/mocks/TokenDataMock'
import { createRedisClient } from '../data/redisClient'

jest.mock('../applicationInfo', () => () => ({
  applicationName: 'test',
  buildNumber: '1',
  gitRef: 'long ref',
  gitShortHash: 'short ref',
  branchName: 'main',
}))

const token = jwt.sign(getTokenDataMock({ user_name: 'FOOTER_USER' }), 'secret')

jest.mock('express-jwt', () => ({
  expressjwt: () => (req: Request, _res: Response, next: NextFunction) => {
    if (req.headers['x-user-token'] !== token) {
      const error = new Error()
      error.name = 'UnauthorizedError'
      return next(error)
    }
    req.auth = getTokenDataMock({ user_name: 'FOOTER_USER' })
    return next()
  },
}))

const contentfulServiceMock = {
  getManagedPages: () => [
    { href: 'url1', text: 'text1' },
    { href: 'url2', text: 'text2' },
  ],
} as unknown as ContentfulService

let app: App
let locationsApi: nock.Scope
let manageUsersApi: nock.Scope

const redisClient = createRedisClient()

async function ensureConnected() {
  if (!redisClient.isOpen) {
    await redisClient.connect()
  }
}
beforeEach(async () => {
  manageUsersApi = nock(config.apis.manageUsersApi.url)
  manageUsersApi.get('/prisonusers/FOOTER_USER/caseloads').reply(200, {
    username: 'FOOTER_USER',
    active: true,
    accountType: '',
    activeCaseload: { id: 'LEI', name: 'Leeds', function: 'GENERAL' },
    caseloads: [{ id: 'LEI', name: 'Leeds', function: 'GENERAL' }],
  })
  locationsApi = nock(config.apis.locationsInsidePrisonApi.url)
  locationsApi.get('/locations/prison/LEI/residential-first-level').reply(200, [])

  nock(config.apis.prisonRegisterApi.url)
    .get('/prisons')
    .reply(200, [{ prisonId: 'LEI', active: true }])

  nock(config.apis.hmppsAuth.url).post('/oauth/token').reply(200, {
    access_token: 'system-token',
    token_type: 'Bearer',
    expires_in: 5000,
  })

  await ensureConnected()
  await redisClient.del('FOOTER_USER_meta_data')

  app = createApp({ ...services(), contentfulService: contentfulServiceMock })
})

afterEach(() => {
  jest.resetAllMocks()
  nock.cleanAll()
})

afterAll(() => {
  nock.restore()
})

describe('GET /footer', () => {
  it('should render a link to the feedback survey', () => {
    return request(app)
      .get('/footer')
      .set('x-user-token', token)
      .expect(200)
      .expect('Content-Type', /json/)
      .expect(res => {
        const $ = cheerio.load(JSON.parse(res.text).html)
        const feedbackLink = $('a[href="https://www.smartsurvey.co.uk/s/43EWY0/"]')
        expect(feedbackLink.text()).toContain('Feedback')
      })
  })

  it('should render a link to accessibility guidelines', () => {
    return request(app)
      .get('/footer')
      .set('x-user-token', token)
      .expect(200)
      .expect('Content-Type', /json/)
      .expect(res => {
        const $ = cheerio.load(JSON.parse(res.text).html)
        const feedbackLink = $('a[href="http://localhost:3002/accessibility-statement"]')
        expect(feedbackLink.text()).toContain('Accessibility')
      })
  })

  it('should render a link to Terms and conditions', () => {
    return request(app)
      .get('/footer')
      .set('x-user-token', token)
      .expect(200)
      .expect('Content-Type', /json/)
      .expect(res => {
        const $ = cheerio.load(JSON.parse(res.text).html)
        const feedbackLink = $('a[href="http://localhost:3002/terms-and-conditions"]')
        expect(feedbackLink.text()).toContain('Acceptable use statement')
      })
  })

  it('should render a link to Privacy policy', () => {
    return request(app)
      .get('/footer')
      .set('x-user-token', token)
      .expect(200)
      .expect('Content-Type', /json/)
      .expect(res => {
        const $ = cheerio.load(JSON.parse(res.text).html)
        const feedbackLink = $('a[href="http://localhost:3002/privacy-policy"]')
        expect(feedbackLink.text()).toContain('Privacy policy')
      })
  })

  it('should render a link to Cookies policy', () => {
    return request(app)
      .get('/footer')
      .set('x-user-token', token)
      .expect(200)
      .expect('Content-Type', /json/)
      .expect(res => {
        const $ = cheerio.load(JSON.parse(res.text).html)
        const feedbackLink = $('a[href="http://localhost:3002/cookies-policy"]')
        expect(feedbackLink.text()).toContain('Cookies policy')
      })
  })

  describe('services links', () => {
    it('should display a list of services', () => {
      return request(app)
        .get('/footer')
        .set('x-user-token', token)
        .set('x-use-latest-features', 'true')
        .expect(200)
        .expect('Content-Type', /json/)
        .expect(res => {
          const $ = cheerio.load(JSON.parse(res.text).html)
          const serviceLinks = $('.connect-dps-common-footer__services-menu').find('a')
          expect(serviceLinks.length).toEqual(5)
        })
    })
  })

  describe('auth', () => {
    it('should send 401 if no token provided', () => {
      return request(app).get('/footer').expect(401)
    })
  })
})
