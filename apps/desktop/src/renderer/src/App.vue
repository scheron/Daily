<script setup lang="ts">
import {ToastsLiteProvider} from "vue-toasts-lite"

import {useAppBootstrap} from "./composables/useAppBootstrap"
import IconsSprite from "./IconsSprite.vue"
import ModalProvider from "./ui/overlays/ModalProvider"

useAppBootstrap()
</script>

<template>
  <RouterView />

  <ModalProvider />
  <IconsSprite />
  <ToastsLiteProvider />
</template>
