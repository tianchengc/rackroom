function iosSession(hostname,specification,api) {
  const suffix = {user:'>',privileged:'#',config:'(config)#',interface:'(config-if)#'};
  let mode = 'user';
  const prompt = () => hostname + suffix[mode];

  function interpret(command) {
    const configuring = mode==='config' || mode==='interface';
    if (command==='?' || command==='help') {
      if (configuring) {
        const help = mode==='config' ? specification.configHelp : specification.interfaceHelp;
        return [help,'do <EXEC command>','end','exit'].join('\n');
      }
      return [
        mode==='user' ? 'enable' : '',
        mode==='privileged' && !specification.readOnly ? 'configure terminal' : '',
        mode==='privileged' ? specification.privilegedHelp : '',
        specification.help,
        'exit',
      ].filter(Boolean).join('\n');
    }
    if (command==='enable' && mode==='user') {
      mode = 'privileged';
      return '';
    }
    if (['configure terminal','conf t','config t'].includes(command) && mode==='privileged') {
      if (specification.readOnly) return '% This device is read-only for this ticket.';
      mode = 'config';
      return 'Enter configuration commands, one per line.';
    }
    if (command==='end' && configuring) {
      mode = 'privileged';
      return '';
    }
    if (command==='exit' && mode!=='user') {
      mode = {interface:'config',config:'privileged',privileged:'user'}[mode];
      return '';
    }
    if (configuring && command.startsWith('do ')) return specification.execute(command.slice(3),'privileged',api);
    const port = /^(?:interface|int) (.+)$/.exec(command)?.[1];
    if (configuring && port && specification.configurationInterface) {
      if (!specification.configurationInterface.includes(port.replaceAll(' ',''))) {
        return '% Select the interface assigned in this ticket.';
      }
      mode = 'interface';
      return '';
    }
    return specification.execute(command,mode,api);
  }
  return {prompt,interpret};
}

export function createTerminal(hostname,specification,api) {
  const commands = [];
  const log = ['Type ? for available commands.'];
  let cursor = 0;
  const session = specification.openSession ? specification.openSession(hostname,{
    ...api,
    notify(text) {
      log.push(text);
      api.refresh();
    },
  }) : iosSession(hostname,specification,api);

  return {
    get prompt() { return session.prompt(); },
    get text() { return log.join('\n'); },
    submit(value) {
      const line = value.trim();
      if (!line) return;
      commands.push(line);
      cursor = commands.length;
      log.push(session.prompt() + ' ' + line);
      const command = line.toLowerCase().replace(/\s+/g,' ');
      const output = session.interpret(command);
      if (output) log.push(output);
    },
    recall(offset) {
      cursor = Math.max(0,Math.min(commands.length,cursor+offset));
      return commands[cursor] ?? '';
    },
    dispose() { session.dispose?.(); },
  };
}
