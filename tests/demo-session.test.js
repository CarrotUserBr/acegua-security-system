(function registerDemoSessionRegression() {
  "use strict";

  window.runDemoSessionRegression = async function runDemoSessionRegression() {
    const provider = dataProviders.demo;
    if (!provider || !/^acegua-demo-test-/.test(provider.databaseName) || isDemoEnvironment() || demoTransitioning) {
      throw new Error("O teste exige um provedor DEMO temporário e uma sessão fora do DEMO.");
    }

    const assert = (condition, message) => {
      if (!condition) throw new Error(message);
    };
    const waitFor = async (condition, message) => {
      for (let attempt = 0; attempt < 100; attempt += 1) {
        if (condition()) return;
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
      throw new Error(message);
    };
    const originalConfirm = window.confirm;
    let blocker = null;
    let releaseOperation = null;
    let exiting = null;
    try {
      await enterDemoEnvironment();
      assert(isDemoEnvironment() && !elements.appShell.inert && !elements.exitDemo.disabled, "Entrada DEMO inativa.");
      setAccountMenuOpen(true);
      assert(!elements.exitDemo.hidden
        && document.querySelector("#account-change-password").hidden
        && elements.cloudSignOut.hidden,
      "O menu da conta apresentou ações incorretas para o DEMO.");
      assert(document.querySelector("#account-menu-role").textContent.includes(currentProfile.roles.name),
        "O menu da conta não mostrou o perfil DEMO atual.");
      setAccountMenuOpen(false);
      openModal();
      elements.form.elements.client.value = "Cliente fictício";
      window.confirm = () => false;
      await exitDemoEnvironment();
      assert(isDemoEnvironment() && !elements.modal.hidden && elements.form.elements.client.value === "Cliente fictício",
        "Cancelar a saída alterou o modal ou a sessão.");

      window.confirm = () => true;
      await exitDemoEnvironment();
      assert(!isDemoEnvironment() && elements.modal.hidden && !elements.appShell.inert,
        "A saída deixou o modal ou o appShell bloqueados.");
      setAccountMenuOpen(true);
      assert(elements.exitDemo.hidden, "A saída do DEMO permaneceu no menu da conta.");
      setAccountMenuOpen(false);
      assert(!document.querySelector(".modal-backdrop:not([hidden])"), "Um modal permaneceu sobre a tela.");
      assert(elements.form.elements.client.value === "", "O formulário da sessão anterior não foi limpo.");

      await enterDemoEnvironment();
      assert(isDemoEnvironment() && !elements.appShell.inert && !elements.exitDemo.disabled, "Reentrada DEMO inativa.");
      openModal();
      blocker = await new Promise((resolve, reject) => {
        const request = indexedDB.open(provider.databaseName);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      const gate = new Promise((resolve) => { releaseOperation = resolve; });
      let operationFinished = false;
      const operation = runDemoProviderOperation(async () => {
        await gate;
        await provider.readCollection("clients");
        operationFinished = true;
      });
      exiting = exitDemoEnvironment();
      await waitFor(() => demoTransitioning && !elements.initializationScreen.hidden, "A saída não aguardou a operação.");
      assert(elements.appShell.inert && elements.exitDemo.disabled && !operationFinished,
        "Os controles não foram bloqueados durante a operação pendente.");
      assert(elements.modal.hidden && document.body.style.overflow === "",
        "Um modal ou bloqueio de rolagem permaneceu durante a saída.");
      let blocked = false;
      try {
        await runDemoProviderOperation(() => provider.readCollection("clients"));
      } catch (error) {
        blocked = error.message.includes("encerrado ou atualizado");
      }
      assert(blocked, "Uma nova operação foi permitida durante a saída.");
      releaseOperation();
      await operation;
      await waitFor(() => elements.initializationMessage.textContent.includes("aguardando conexões"),
        "A exclusão bloqueada não foi informada.");
      assert(isDemoEnvironment() && demoTransitioning && elements.appShell.inert,
        "A saída terminou antes da exclusão bloqueada.");
      blocker.close();
      blocker = null;
      await exiting;
      exiting = null;
      assert(!isDemoEnvironment() && !elements.appShell.inert, "A saída não terminou após liberar a conexão.");
      assert(!document.querySelector(".modal-backdrop:not([hidden])"), "Um modal bloqueou a tela após a exclusão.");
      return "PASS: cancelamento, limpeza de modais, reentrada e exclusão bloqueada";
    } finally {
      try {
        if (releaseOperation) releaseOperation();
        if (blocker) blocker.close();
        if (exiting) await exiting;
        provider.close();
        await provider.deleteDatabase();
      } finally {
        window.confirm = originalConfirm;
      }
    }
  };
})();
