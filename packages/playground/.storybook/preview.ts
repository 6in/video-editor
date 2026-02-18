import React from 'react'
import type { Preview } from '@storybook/react-vite'
import './preview.css'

globalThis.React = React

const preview: Preview = {
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
  },
}

export default preview
