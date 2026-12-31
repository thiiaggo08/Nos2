(() => {
  const expected = "nos2-luxo-vermelho-atualizacao-1";
  const button = document.getElementById('atualizar');
  const status = document.getElementById('estado');
  const workers = navigator.serviceWorker;
  const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
  function workerVersion(worker) {
    return new Promise(resolve => {
      if (!worker) { resolve(null); return; }
      const channel = new MessageChannel();
      const timeout = setTimeout(() => finish(null), 900);
      function finish(value) {
        clearTimeout(timeout);
        channel.port1.close();
        resolve(value);
      }
      channel.port1.onmessage = event => finish(event.data);
      try { worker.postMessage({tipo:'versao'}, [channel.port2]); }
      catch { finish(null); }
    });
  }
  async function update() {
    button.disabled = true;
    status.textContent = 'Buscando e preparando a atualização…';
    try {
      if (!workers) throw Error('service worker unavailable');
      const scope = new URL('./', location.href);
      const registration = await workers.register(new URL('sw.js', scope), {scope:scope.href,updateViaCache:'none'});
      if (await workerVersion(registration.active) !== expected && !registration.installing) {
        await registration.update();
      }
      const deadline = Date.now()+120000;
      let sent = false;
      while (Date.now()<deadline) {
        if (await workerVersion(registration.active)===expected && registration.active?.state==='activated') {
          status.textContent = 'Luxo Vermelho está ativo neste navegador. Abra o app para confirmar.';
          return;
        }
        if (!sent && await workerVersion(registration.waiting)===expected) {
          registration.waiting?.postMessage({tipo:'atualizar'});
          sent = true;
          status.textContent = 'Ativando a versão nova…';
        }
        await delay(1000);
      }
      status.textContent = 'A versão nova ainda não foi ativada. Se estiver online, toque em Atualizar agora para tentar de novo.';
    } catch {
      status.textContent = 'A atualização não pôde ser concluída. Verifique a conexão e tente de novo.';
    } finally {
      button.disabled = false;
    }
  }
  button.addEventListener('click', update);
})();
