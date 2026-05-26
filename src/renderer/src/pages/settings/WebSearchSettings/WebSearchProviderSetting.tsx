import { ExportOutlined } from '@ant-design/icons'
import BingLogo from '@renderer/assets/images/search/bing.svg'
import GoogleLogo from '@renderer/assets/images/search/google.svg'
import { WEB_SEARCH_PROVIDER_CONFIG } from '@renderer/config/webSearchProviders'
import { useDefaultWebSearchProvider, useWebSearchProvider } from '@renderer/hooks/useWebSearchProviders'
import type { WebSearchProviderId } from '@renderer/types'
import { Button, Divider, Flex } from 'antd'
import Link from 'antd/es/typography/Link'
import type { FC } from 'react'
import { useTranslation } from 'react-i18next'
import styled from 'styled-components'

import { SettingHelpText, SettingHelpTextRow, SettingSubtitle, SettingTitle } from '..'

interface Props {
  providerId: WebSearchProviderId
}

const WebSearchProviderSetting: FC<Props> = ({ providerId }) => {
  const { provider } = useWebSearchProvider(providerId)
  const { provider: defaultProvider, setDefaultProvider } = useDefaultWebSearchProvider()
  const { t } = useTranslation()

  const webSearchProviderConfig = WEB_SEARCH_PROVIDER_CONFIG[provider.id]
  const officialWebsite = webSearchProviderConfig?.websites?.official

  const openLocalProviderSettings = async () => {
    if (officialWebsite) {
      await window.api.searchService.openSearchWindow(provider.id, true)
      await window.api.searchService.openUrlInSearchWindow(provider.id, officialWebsite)
    }
  }

  const getWebSearchProviderLogo = (pid: WebSearchProviderId) => {
    switch (pid) {
      case 'local-google':
        return GoogleLogo
      case 'local-bing':
        return BingLogo
      default:
        return undefined
    }
  }

  const providerLogo = getWebSearchProviderLogo(provider.id)
  const isDefault = defaultProvider?.id === provider.id
  const canSetAsDefault = !isDefault

  const handleSetAsDefault = () => {
    if (canSetAsDefault) {
      setDefaultProvider(provider)
    }
  }

  return (
    <>
      <SettingTitle>
        <Flex align="center" justify="space-between" style={{ width: '100%' }}>
          <Flex align="center" gap={8}>
            {providerLogo ? (
              <img src={providerLogo} alt={provider.name} className="h-5 w-5 object-contain" />
            ) : (
              <div className="h-5 w-5 rounded bg-[var(--color-background-soft)]" />
            )}
            <ProviderName> {provider.name}</ProviderName>
            {officialWebsite && webSearchProviderConfig?.websites && (
              <Link target="_blank" href={webSearchProviderConfig.websites.official}>
                <ExportOutlined style={{ color: 'var(--color-text)', fontSize: '12px' }} />
              </Link>
            )}
          </Flex>
          <Button type="default" disabled={!canSetAsDefault} onClick={handleSetAsDefault}>
            {isDefault ? t('settings.tool.websearch.is_default') : t('settings.tool.websearch.set_as_default')}
          </Button>
        </Flex>
      </SettingTitle>
      <Divider style={{ width: '100%', margin: '10px 0' }} />
      <SettingSubtitle style={{ marginTop: 5, marginBottom: 10 }}>
        {t('settings.tool.websearch.local_provider.settings')}
      </SettingSubtitle>
      <Button type="primary" onClick={openLocalProviderSettings} icon={<ExportOutlined />}>
        {t('settings.tool.websearch.local_provider.open_settings', { provider: provider.name })}
      </Button>
      <SettingHelpTextRow style={{ marginTop: 10 }}>
        <SettingHelpText>{t('settings.tool.websearch.local_provider.hint')}</SettingHelpText>
      </SettingHelpTextRow>
    </>
  )
}

const ProviderName = styled.span`
  font-size: 14px;
  font-weight: 500;
`

export default WebSearchProviderSetting
