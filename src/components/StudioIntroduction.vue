<template>
  <RouterLink class="studio-introduction" :to="{ path: '/about', hash: '#about' }">
    工作室介绍
  </RouterLink>
</template>
<style scoped>
.studio-introduction {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 44px;
  padding: 10px 20px;
  box-sizing: border-box;
  border: 1px solid currentColor;
  border-radius: 99px;
  background: transparent;
  color: inherit;
  font: inherit;
  text-decoration: none;
  white-space: nowrap;
}
.studio-introduction:hover {
  text-decoration: underline;
  text-underline-offset: 4px;
}
.studio-introduction:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: 4px;
}
</style>
