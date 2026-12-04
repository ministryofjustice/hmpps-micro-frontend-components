import ComponentsController, { FooterViewModel, HeaderViewModel } from './componentsController'
import type { SharedData } from '../interfaces/externalContract'
import ContentfulService from '../services/contentfulService'
import config from '../config'
import { activeCaseLoadMock, hmppsUserMock, prisonUserMock, servicesMock } from '../../tests/mocks/hmppsUserMock'

const contentfulServiceMock = {
  getManagedPages: () => [
    { href: 'url1', text: 'text1' },
    { href: 'url2', text: 'text2' },
  ],
} as unknown as ContentfulService

const controller = new ComponentsController(contentfulServiceMock)

const expectedHeaderViewModel: HeaderViewModel = {
  component: 'header',
  hasJavascript: true,
  isPrisonUser: true,
  ingressUrl: 'http://localhost:3000',
  changeCaseLoadLink: 'http://localhost:3002/change-caseload',
  dpsSearchLink: 'http://localhost:3001/prisoner-search',
  manageDetailsLink: 'http://localhost:9090/auth/account-details',
  menuLink: 'http://localhost:3002#homepage-services',
}

const expectedFooterViewModel: FooterViewModel = {
  managedPages: [
    {
      href: `${config.serviceUrls.newDps.url}/accessibility-statement`,
      text: 'Accessibility',
    },
    {
      href: `${config.serviceUrls.newDps.url}/terms-and-conditions`,
      text: 'Acceptable use statement',
    },
    {
      href: `${config.serviceUrls.newDps.url}/privacy-policy`,
      text: 'Privacy policy',
    },
    {
      href: `${config.serviceUrls.newDps.url}/cookies-policy`,
      text: 'Cookies policy',
    },
  ],
  isPrisonUser: true,
  component: 'footer',
  hasJavascript: false,
}

const expectedMeta: SharedData = {
  activeCaseLoad: activeCaseLoadMock,
  caseLoads: [activeCaseLoadMock],
  services: servicesMock,
  allocationJobResponsibilities: [],
  cspDirectives: {},
}

describe('componentsController', () => {
  afterEach(() => {
    jest.clearAllMocks()
  })

  describe('getHeaderViewModel', () => {
    it('should return the HeaderViewModel for a prison user', async () => {
      const output = await controller.getHeaderViewModel(prisonUserMock)
      expect(output).toEqual({ ...expectedHeaderViewModel, isPrisonUser: true })
    })

    it('should return the HeaderViewModel for a non-prison user', async () => {
      const output = await controller.getHeaderViewModel(hmppsUserMock)
      expect(output).toEqual({ ...expectedHeaderViewModel, isPrisonUser: false })
    })

    it('should not add the caseloadChanged param to the change caseload link by default', async () => {
      const output = await controller.getHeaderViewModel(prisonUserMock)
      expect(output.changeCaseLoadLink).toEqual('http://localhost:3002/change-caseload')
    })

    it('should not add the caseloadChanged param when notifyCaseloadChange is false', async () => {
      const output = await controller.getHeaderViewModel(prisonUserMock, false)
      expect(output.changeCaseLoadLink).toEqual('http://localhost:3002/change-caseload')
    })

    it('should add the caseloadChanged param when notifyCaseloadChange is true', async () => {
      const output = await controller.getHeaderViewModel(prisonUserMock, true)
      expect(output.changeCaseLoadLink).toEqual('http://localhost:3002/change-caseload?caseloadChanged=true')
    })

    it('should not add the caseloadChanged param for a non-NOMIS user even when notifyCaseloadChange is true', async () => {
      const output = await controller.getHeaderViewModel(hmppsUserMock, true)
      expect(output.changeCaseLoadLink).toEqual('http://localhost:3002/change-caseload')
    })
  })

  describe('getFooterViewModel', () => {
    it('should return the FooterViewModel with links from contentful if flag is true', async () => {
      config.contentfulFooterLinksEnabled = true
      const output = await controller.getFooterViewModel(prisonUserMock)
      expect(output).toEqual({
        managedPages: [
          { href: 'url1', text: 'text1' },
          { href: 'url2', text: 'text2' },
        ],
        isPrisonUser: true,
        component: 'footer',
        hasJavascript: false,
      })
    })

    it('should return the FooterViewModel with default links if flag is false', async () => {
      config.contentfulFooterLinksEnabled = false
      const output = await controller.getFooterViewModel(prisonUserMock)
      expect(output).toEqual(expectedFooterViewModel)
    })

    it('should return the FooterViewModel for non-prison users', async () => {
      config.contentfulFooterLinksEnabled = false
      const output = await controller.getFooterViewModel(hmppsUserMock)
      expect(output).toEqual({ ...expectedFooterViewModel, isPrisonUser: false })
    })
  })

  describe('getViewModels', () => {
    it('should get view models for prison users', async () => {
      const output = await controller.getViewModels(['header', 'footer'], prisonUserMock)

      expect(output).toEqual({
        header: expectedHeaderViewModel,
        footer: expectedFooterViewModel,
        meta: expectedMeta,
      })
    })

    it('should get view models for non-prison users', async () => {
      const output = await controller.getViewModels(['header', 'footer'], hmppsUserMock)

      expect(output).toEqual({
        header: { ...expectedHeaderViewModel, isPrisonUser: false },
        footer: { ...expectedFooterViewModel, isPrisonUser: false },
        meta: {
          activeCaseLoad: null,
          caseLoads: [],
          services: [],
          allocationJobResponsibilities: [],
          cspDirectives: {},
        } satisfies SharedData,
      })
    })

    it('should add the caseloadChanged param to the header link when notifyCaseloadChange is true', async () => {
      const output = await controller.getViewModels(['header', 'footer'], prisonUserMock, true)

      expect(output).toEqual({
        header: {
          ...expectedHeaderViewModel,
          changeCaseLoadLink: 'http://localhost:3002/change-caseload?caseloadChanged=true',
        },
        footer: expectedFooterViewModel,
        meta: expectedMeta,
      })
    })

    it('should work for single components, header', async () => {
      const output = await controller.getViewModels(['header'], prisonUserMock)

      expect(output).toEqual({
        header: expectedHeaderViewModel,
        meta: expectedMeta,
      })
    })

    it('should work for single components, footer', async () => {
      const output = await controller.getViewModels(['footer'], prisonUserMock)

      expect(output).toEqual({
        footer: expectedFooterViewModel,
        meta: expectedMeta,
      })
    })
  })
})
